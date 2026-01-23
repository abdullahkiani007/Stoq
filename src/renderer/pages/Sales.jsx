import React, { useState, useEffect, useRef } from 'react';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import SearchInput from '../components/SearchInput';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { electronAPI } from '../utils/electronAPI';

function Sales() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [categoryProducts, setCategoryProducts] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [isNewSale, setIsNewSale] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState('category'); // 'category' or 'search'
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const searchInputRef = useRef(null);
  const [expandedSaleId, setExpandedSaleId] = useState(null);
  const [expandedSaleItems, setExpandedSaleItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);

  // Sorting and Filtering state
  const [sortBy, setSortBy] = useState('date'); // 'date', 'amount', 'items'
  const [sortOrder, setSortOrder] = useState('desc'); // 'asc' or 'desc'
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterPreset, setFilterPreset] = useState('all'); // 'all', 'today', 'week', 'month', 'custom'
  const [salesWithItemCount, setSalesWithItemCount] = useState([]);

  useEffect(() => {
    loadSales();
    loadProducts();
    loadCategories();
  }, []);

  useEffect(() => {
    if (selectedCategory) {
      loadSubcategories(selectedCategory);
      setSelectedSubcategory('');
      setSelectedProduct('');
      setCategoryProducts([]);
    } else {
      setSubcategories([]);
      setCategoryProducts([]);
    }
  }, [selectedCategory]);

  useEffect(() => {
    if (selectedSubcategory) {
      loadProductsBySubcategory(selectedSubcategory);
    } else if (selectedCategory) {
      loadProductsByCategory(selectedCategory);
    } else {
      setCategoryProducts([]);
    }
  }, [selectedSubcategory, selectedCategory]);

  useEffect(() => {
    if (searchQuery.length > 0 && searchMode === 'search') {
      handleProductSearch(searchQuery);
    } else {
      setSearchResults([]);
    }
  }, [searchQuery, searchMode]);

  useKeyboardShortcuts([
    {
      key: 'n',
      ctrl: true,
      handler: () => {
        if (!isNewSale) {
          handleStartNewSale();
        }
      },
    },
    {
      key: 'f',
      ctrl: true,
      handler: () => {
        if (isNewSale && searchInputRef.current) {
          setSearchMode('search');
          searchInputRef.current.focus();
        }
      },
    },
  ]);

  const loadSales = async () => {
    setLoading(true);
    try {
      const data = await electronAPI.getSales({ limit: 200 });
      setSales(data);

      // Load item counts for each sale
      const salesWithCounts = await Promise.all(
        data.map(async (sale) => {
          try {
            const fullSale = await electronAPI.getSale(sale.id);
            return { ...sale, item_count: fullSale.items?.length || 0 };
          } catch {
            return { ...sale, item_count: 0 };
          }
        })
      );
      setSalesWithItemCount(salesWithCounts);
    } catch (error) {
      console.error('Error loading sales:', error);
      alert('Failed to load sales');
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const data = await electronAPI.getProducts();
      setProducts(data.filter(p => p.enabled === 1));
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await electronAPI.getCategories();
      setCategories(data);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const loadSubcategories = async (categoryId) => {
    try {
      const data = await electronAPI.getSubcategoriesByCategory(categoryId);
      setSubcategories(data);
    } catch (error) {
      console.error('Error loading subcategories:', error);
    }
  };

  const loadProductsByCategory = async (categoryId) => {
    try {
      const data = await electronAPI.getProductsByCategory(categoryId);
      setCategoryProducts(data);
    } catch (error) {
      console.error('Error loading products by category:', error);
    }
  };

  const loadProductsBySubcategory = async (subcategoryId) => {
    try {
      const data = await electronAPI.getProductsBySubcategory(subcategoryId);
      setCategoryProducts(data);
    } catch (error) {
      console.error('Error loading products by subcategory:', error);
    }
  };

  const handleProductSearch = async (query) => {
    try {
      const results = await electronAPI.searchProducts(query);
      setSearchResults(results);
    } catch (error) {
      console.error('Error searching products:', error);
    }
  };

  const handleStartNewSale = () => {
    setIsNewSale(true);
    setCart([]);
    setSaleDate(new Date().toISOString().split('T')[0]);
    setSearchQuery('');
    setSearchMode('category');
    setSelectedCategory('');
    setSelectedSubcategory('');
    setSelectedProduct('');
  };

  const handleCancelSale = () => {
    if (cart.length > 0 && !window.confirm('Cancel this sale? All items will be removed.')) {
      return;
    }
    setIsNewSale(false);
    setCart([]);
    setSearchQuery('');
    setSearchMode('category');
    setSelectedCategory('');
    setSelectedSubcategory('');
    setSelectedProduct('');
  };

  const handleAddToCart = (product) => {
    const existingItem = cart.find(item => item.product_id === product.id);

    if (existingItem) {
      setCart(cart.map(item =>
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + 1, subtotal: (item.quantity + 1) * item.unit_price }
          : item
      ));
    } else {
      setCart([...cart, {
        product_id: product.id,
        product_name: product.name,
        product_unit: product.unit,
        quantity: 1,
        unit_price: product.selling_price,
        subtotal: product.selling_price,
      }]);
    }

    // Reset selection
    setSearchQuery('');
    setSearchResults([]);
    setSelectedProduct('');
    if (searchMode === 'search') {
      // Auto-fill category info when product selected via search
      setSelectedCategory(product.category_id || '');
      if (product.subcategory_id) {
        setSelectedSubcategory(product.subcategory_id);
        loadSubcategories(product.category_id);
      }
    }
  };

  const handleCategoryProductSelect = () => {
    if (selectedProduct) {
      const product = categoryProducts.find(p => p.id === parseInt(selectedProduct));
      if (product) {
        handleAddToCart(product);
      }
    }
  };

  const handleUpdateQuantity = (productId, newQuantity) => {
    if (newQuantity <= 0) {
      handleRemoveFromCart(productId);
      return;
    }
    setCart(cart.map(item =>
      item.product_id === productId
        ? { ...item, quantity: parseFloat(newQuantity), subtotal: parseFloat(newQuantity) * item.unit_price }
        : item
    ));
  };

  const handleRemoveFromCart = (productId) => {
    setCart(cart.filter(item => item.product_id !== productId));
  };

  const calculateTotal = () => {
    return cart.reduce((sum, item) => sum + item.subtotal, 0);
  };

  const handleSaveSale = async () => {
    if (cart.length === 0) {
      alert('Please add at least one item to the sale');
      return;
    }

    // Check for negative stock
    for (const item of cart) {
      const product = products.find(p => p.id === item.product_id);
      if (product && product.current_stock < item.quantity) {
        if (!window.confirm(`Warning: ${product.name} has only ${product.current_stock} ${product.unit} in stock. You are trying to sell ${item.quantity}. Continue anyway?`)) {
          return;
        }
      }
    }

    setLoading(true);
    try {
      await electronAPI.createSale({
        sale_date: saleDate,
        items: cart,
      });
      await loadSales();
      await loadProducts();
      setIsNewSale(false);
      setCart([]);
      setSearchQuery('');
      setSearchMode('category');
      setSelectedCategory('');
      setSelectedSubcategory('');
      setSelectedProduct('');
    } catch (error) {
      console.error('Error saving sale:', error);
      alert('Failed to save sale: ' + (error.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const handleEditSale = async (sale) => {
    setLoading(true);
    try {
      const fullSale = await electronAPI.getSale(sale.id);
      setEditingSale(fullSale);
      setCart(fullSale.items.map(item => ({
        product_id: item.product_id,
        product_name: item.product_name,
        product_unit: item.product_unit,
        quantity: item.quantity,
        unit_price: item.unit_price,
        subtotal: item.subtotal,
      })));
      setSaleDate(fullSale.sale_date);
      setIsEditModalOpen(true);
    } catch (error) {
      console.error('Error loading sale:', error);
      alert('Failed to load sale details');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSale = async () => {
    if (cart.length === 0) {
      alert('Please add at least one item to the sale');
      return;
    }

    setLoading(true);
    try {
      await electronAPI.updateSale(editingSale.id, {
        sale_date: saleDate,
        items: cart,
      });
      await loadSales();
      await loadProducts();
      setIsEditModalOpen(false);
      setEditingSale(null);
      setCart([]);
    } catch (error) {
      console.error('Error updating sale:', error);
      alert('Failed to update sale. ' + (error.message || ''));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSale = async (id) => {
    if (!window.confirm('Are you sure you want to delete this sale? This will restore inventory.')) {
      return;
    }

    setLoading(true);
    try {
      await electronAPI.deleteSale(id);
      await loadSales();
      await loadProducts();
    } catch (error) {
      console.error('Error deleting sale:', error);
      alert('Failed to delete sale: ' + (error.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const handleToggleSaleExpand = async (sale) => {
    if (expandedSaleId === sale.id) {
      setExpandedSaleId(null);
      setExpandedSaleItems([]);
      return;
    }

    setLoadingItems(true);
    setExpandedSaleId(sale.id);
    try {
      const fullSale = await electronAPI.getSale(sale.id);
      setExpandedSaleItems(fullSale.items || []);
    } catch (error) {
      console.error('Error loading sale items:', error);
      setExpandedSaleItems([]);
    } finally {
      setLoadingItems(false);
    }
  };

  // Handle filter preset change
  const handleFilterPresetChange = (preset) => {
    setFilterPreset(preset);
    const today = new Date();

    switch (preset) {
      case 'today':
        const todayStr = today.toISOString().split('T')[0];
        setFilterDateFrom(todayStr);
        setFilterDateTo(todayStr);
        break;
      case 'week':
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - today.getDay());
        setFilterDateFrom(weekStart.toISOString().split('T')[0]);
        setFilterDateTo(today.toISOString().split('T')[0]);
        break;
      case 'month':
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        setFilterDateFrom(monthStart.toISOString().split('T')[0]);
        setFilterDateTo(today.toISOString().split('T')[0]);
        break;
      case 'last30':
        const thirtyDaysAgo = new Date(today);
        thirtyDaysAgo.setDate(today.getDate() - 30);
        setFilterDateFrom(thirtyDaysAgo.toISOString().split('T')[0]);
        setFilterDateTo(today.toISOString().split('T')[0]);
        break;
      case 'all':
      default:
        setFilterDateFrom('');
        setFilterDateTo('');
        break;
    }
  };

  // Clear all filters
  const clearFilters = () => {
    setFilterPreset('all');
    setFilterDateFrom('');
    setFilterDateTo('');
    setSortBy('date');
    setSortOrder('desc');
  };

  // Get filtered and sorted sales
  const getProcessedSales = () => {
    let result = salesWithItemCount.length > 0 ? [...salesWithItemCount] : [...sales];

    // Apply date filters
    if (filterDateFrom) {
      result = result.filter(sale => sale.sale_date >= filterDateFrom);
    }
    if (filterDateTo) {
      result = result.filter(sale => sale.sale_date <= filterDateTo);
    }

    // Apply sorting
    result.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'date':
          comparison = new Date(a.sale_date) - new Date(b.sale_date);
          break;
        case 'amount':
          comparison = parseFloat(a.total_amount) - parseFloat(b.total_amount);
          break;
        case 'items':
          comparison = (a.item_count || 0) - (b.item_count || 0);
          break;
        default:
          comparison = 0;
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return result;
  };

  const processedSales = getProcessedSales();

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Sales</h1>
        {!isNewSale && (
          <Button onClick={handleStartNewSale}>
            + Start New Sale
          </Button>
        )}
      </div>

      {isNewSale && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">New Sale</h2>
            <div className="flex space-x-2">
              <Input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-auto"
              />
              <Button variant="secondary" onClick={handleCancelSale}>
                Cancel
              </Button>
              <Button onClick={handleSaveSale} disabled={loading || cart.length === 0}>
                Save Sale
              </Button>
            </div>
          </div>

          {/* Mode Selection */}
          <div className="mb-4 flex space-x-2 border-b">
            <button
              onClick={() => {
                setSearchMode('category');
                setSearchQuery('');
                setSearchResults([]);
              }}
              className={`px-4 py-2 font-medium ${searchMode === 'category'
                ? 'border-b-2 border-blue-500 text-blue-600'
                : 'text-gray-600 hover:text-gray-900'
                }`}
            >
              Category Selection
            </button>
            <button
              onClick={() => {
                setSearchMode('search');
                setSelectedCategory('');
                setSelectedSubcategory('');
                setSelectedProduct('');
                setCategoryProducts([]);
                if (searchInputRef.current) {
                  searchInputRef.current.focus();
                }
              }}
              className={`px-4 py-2 font-medium ${searchMode === 'search'
                ? 'border-b-2 border-blue-500 text-blue-600'
                : 'text-gray-600 hover:text-gray-900'
                }`}
            >
              Direct Search (Ctrl+F)
            </button>
          </div>

          {/* Category Selection Mode */}
          {searchMode === 'category' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value);
                    setSelectedSubcategory('');
                    setSelectedProduct('');
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {selectedCategory && subcategories.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Subcategory <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedSubcategory}
                    onChange={(e) => {
                      setSelectedSubcategory(e.target.value);
                      setSelectedProduct('');
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Select Subcategory</option>
                    {subcategories.map((subcat) => (
                      <option key={subcat.id} value={subcat.id}>
                        {subcat.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedCategory && categoryProducts.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Product <span className="text-red-500">*</span>
                  </label>
                  <div className="flex space-x-2">
                    <select
                      value={selectedProduct}
                      onChange={(e) => setSelectedProduct(e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select Product</option>
                      {categoryProducts.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} - ${parseFloat(product.selling_price).toFixed(2)} (Stock: {product.current_stock} {product.unit})
                        </option>
                      ))}
                    </select>
                    <Button
                      onClick={handleCategoryProductSelect}
                      disabled={!selectedProduct}
                    >
                      Add to Cart
                    </Button>
                  </div>
                </div>
              )}

              {selectedCategory && categoryProducts.length === 0 && !selectedSubcategory && subcategories.length === 0 && (
                <div className="text-center py-4 text-gray-500">
                  No products found in this category
                </div>
              )}
            </div>
          )}

          {/* Direct Search Mode */}
          {searchMode === 'search' && (
            <div className="mb-4">
              <SearchInput
                ref={searchInputRef}
                placeholder="Search product by name or alias... (Ctrl+F to focus)"
                onSearch={setSearchQuery}
                suggestions={searchResults}
                onSelect={(product) => {
                  handleAddToCart(product);
                  // Auto-fill category info
                  if (product.category_id) {
                    setSelectedCategory(product.category_id);
                    loadSubcategories(product.category_id);
                  }
                  if (product.subcategory_id) {
                    setSelectedSubcategory(product.subcategory_id);
                  }
                }}
                autoFocus
              />
              {selectedCategory && (
                <div className="mt-2 text-sm text-gray-600">
                  Category: {categories.find(c => c.id === selectedCategory)?.name || ''}
                  {selectedSubcategory && ` > ${subcategories.find(s => s.id === selectedSubcategory)?.name || ''}`}
                </div>
              )}
            </div>
          )}

          {/* Cart */}
          {cart.length > 0 && (
            <div className="border rounded-lg p-4 mb-4 mt-4">
              <h3 className="font-semibold mb-3">Cart Items</h3>
              <div className="space-y-2">
                {cart.map((item) => (
                  <div key={item.product_id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <div className="flex-1">
                      <span className="font-medium">{item.product_name}</span>
                      <span className="text-gray-500 ml-2">({item.product_unit})</span>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="flex items-center space-x-2">
                        <label className="text-sm">Qty:</label>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(e) => handleUpdateQuantity(item.product_id, parseFloat(e.target.value) || 0)}
                          className="w-20 px-2 py-1 border rounded"
                        />
                      </div>
                      <span className="w-24 text-right">${item.unit_price.toFixed(2)}</span>
                      <span className="w-24 text-right font-semibold">${item.subtotal.toFixed(2)}</span>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleRemoveFromCart(item.product_id)}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t flex justify-end">
                <div className="text-right">
                  <div className="text-2xl font-bold">
                    Total: ${calculateTotal().toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Enhanced Sales List */}
      <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl p-6 shadow-inner">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent flex items-center gap-2">
            <span className="text-2xl">📊</span> Sales History
          </h2>
          <div className="text-sm text-gray-500 bg-white px-3 py-1 rounded-full shadow-sm">
            {processedSales.length} of {sales.length} sales
          </div>
        </div>

        {/* Filter & Sort Controls */}
        <div className="bg-white rounded-xl p-4 mb-4 shadow-sm border border-gray-100">
          <div className="flex flex-wrap gap-4 items-end">
            {/* Date Filter Presets */}
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Quick Filters
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: 'all', label: 'All Time', icon: '📅' },
                  { value: 'today', label: 'Today', icon: '🌅' },
                  { value: 'week', label: 'This Week', icon: '📆' },
                  { value: 'month', label: 'This Month', icon: '🗓️' },
                  { value: 'last30', label: 'Last 30 Days', icon: '📊' },
                ].map((preset) => (
                  <button
                    key={preset.value}
                    onClick={() => handleFilterPresetChange(preset.value)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-1.5 ${filterPreset === preset.value
                      ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                  >
                    <span>{preset.icon}</span>
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Date Range */}
            <div className="flex gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  From
                </label>
                <input
                  type="date"
                  value={filterDateFrom}
                  onChange={(e) => {
                    setFilterDateFrom(e.target.value);
                    setFilterPreset('custom');
                  }}
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  To
                </label>
                <input
                  type="date"
                  value={filterDateTo}
                  onChange={(e) => {
                    setFilterDateTo(e.target.value);
                    setFilterPreset('custom');
                  }}
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          {/* Sorting Controls */}
          <div className="flex flex-wrap gap-4 items-center mt-4 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Sort by:
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="date">📅 Date</option>
                <option value="amount">💰 Amount</option>
                <option value="items">📦 Number of Items</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Order:
              </label>
              <button
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
              >
                {sortOrder === 'desc' ? (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                    </svg>
                    Highest First
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h9m5-4v12m0 0l-4-4m4 4l4-4" />
                    </svg>
                    Lowest First
                  </>
                )}
              </button>
            </div>

            {/* Clear Filters */}
            {(filterPreset !== 'all' || sortBy !== 'date' || sortOrder !== 'desc') && (
              <button
                onClick={clearFilters}
                className="ml-auto px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Clear Filters
              </button>
            )}
          </div>

          {/* Active Filter Summary */}
          {filterPreset !== 'all' && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <div className="text-sm text-gray-600 flex items-center gap-2">
                <span className="text-blue-500">🔍</span>
                Showing sales from
                <span className="font-semibold text-blue-600">{filterDateFrom || 'start'}</span>
                to
                <span className="font-semibold text-blue-600">{filterDateTo || 'now'}</span>
                • Found <span className="font-bold text-green-600">{processedSales.length}</span> matching sales
              </div>
            </div>
          )}
        </div>

        {loading && !sales.length ? (
          <div className="text-center py-12">
            <div className="inline-block w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
            <p className="mt-3 text-gray-500">Loading sales...</p>
          </div>
        ) : processedSales.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl shadow-sm">
            <div className="text-5xl mb-4">{sales.length === 0 ? '🛒' : '🔍'}</div>
            <p className="text-gray-500 text-lg">
              {sales.length === 0 ? 'No sales recorded yet' : 'No sales match your filters'}
            </p>
            <p className="text-gray-400 text-sm mt-1">
              {sales.length === 0 ? 'Start a new sale to see it here!' : 'Try adjusting your filter criteria'}
            </p>
            {sales.length > 0 && (
              <button
                onClick={clearFilters}
                className="mt-4 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {processedSales.map((sale) => (
              <div
                key={sale.id}
                className={`bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden border ${expandedSaleId === sale.id ? 'border-blue-300 ring-2 ring-blue-100' : 'border-gray-100'
                  }`}
              >
                {/* Sale Header (clickable) */}
                <div
                  className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => handleToggleSaleExpand(sale)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Expand Icon */}
                      <div className={`w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white transition-transform duration-300 ${expandedSaleId === sale.id ? 'rotate-180' : ''}`}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>

                      {/* Date */}
                      <div>
                        <div className="font-semibold text-gray-800">
                          {new Date(sale.sale_date).toLocaleDateString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </div>
                        <div className="text-xs text-gray-400">
                          {new Date(sale.created_at).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-6">
                      {/* Items Badge */}
                      <div className="flex items-center gap-1.5 bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-sm font-medium">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                        </svg>
                        <span className="font-bold">{sale.item_count || '?'}</span>
                        <span>items</span>
                      </div>

                      {/* Total Amount */}
                      <div className="text-right">
                        <div className="text-2xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                          ${parseFloat(sale.total_amount).toFixed(2)}
                        </div>
                        <div className="text-xs text-gray-400">Total</div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleEditSale(sale)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit Sale"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeleteSale(sale.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete Sale"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expanded Items Section */}
                {expandedSaleId === sale.id && (
                  <div className="border-t border-gray-100 bg-gradient-to-b from-gray-50 to-white">
                    <div className="p-4">
                      <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3 flex items-center gap-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                        Items Sold
                      </h4>

                      {loadingItems ? (
                        <div className="flex items-center justify-center py-6">
                          <div className="inline-block w-6 h-6 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
                          <span className="ml-2 text-gray-500">Loading items...</span>
                        </div>
                      ) : expandedSaleItems.length === 0 ? (
                        <div className="text-center py-4 text-gray-400">
                          No items found
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full">
                            <thead>
                              <tr className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                <th className="pb-3 pl-3">Product</th>
                                <th className="pb-3 text-center">Quantity</th>
                                <th className="pb-3 text-right">Unit Price</th>
                                <th className="pb-3 text-right pr-3">Subtotal</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {expandedSaleItems.map((item, index) => (
                                <tr key={index} className="hover:bg-blue-50/30 transition-colors">
                                  <td className="py-3 pl-3">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-sm font-bold">
                                        {item.product_name?.charAt(0)?.toUpperCase() || '?'}
                                      </div>
                                      <div>
                                        <div className="font-medium text-gray-800">{item.product_name}</div>
                                        <div className="text-xs text-gray-400">{item.product_unit || 'unit'}</div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3 text-center">
                                    <span className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm font-semibold">
                                      {item.quantity}
                                    </span>
                                  </td>
                                  <td className="py-3 text-right text-gray-600">
                                    ${parseFloat(item.unit_price).toFixed(2)}
                                  </td>
                                  <td className="py-3 text-right pr-3 font-semibold text-gray-800">
                                    ${parseFloat(item.subtotal).toFixed(2)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="border-t-2 border-gray-200">
                                <td colSpan="3" className="py-3 pl-3 text-right font-semibold text-gray-600">
                                  Total ({expandedSaleItems.length} items):
                                </td>
                                <td className="py-3 text-right pr-3">
                                  <span className="text-lg font-bold text-green-600">
                                    ${parseFloat(sale.total_amount).toFixed(2)}
                                  </span>
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Sale Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingSale(null);
          setCart([]);
        }}
        title="Edit Sale"
        size="lg"
      >
        <div className="space-y-4">
          <Input
            type="date"
            label="Sale Date"
            value={saleDate}
            onChange={(e) => setSaleDate(e.target.value)}
          />

          <div className="mb-4">
            <SearchInput
              placeholder="Search product to add..."
              onSearch={setSearchQuery}
              suggestions={searchResults}
              onSelect={handleAddToCart}
            />
          </div>

          {cart.length > 0 && (
            <div className="border rounded-lg p-4">
              <h3 className="font-semibold mb-3">Items</h3>
              <div className="space-y-2">
                {cart.map((item) => (
                  <div key={item.product_id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <div className="flex-1">
                      <span className="font-medium">{item.product_name}</span>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="flex items-center space-x-2">
                        <label className="text-sm">Qty:</label>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(e) => handleUpdateQuantity(item.product_id, parseFloat(e.target.value) || 0)}
                          className="w-20 px-2 py-1 border rounded"
                        />
                      </div>
                      <span className="w-24 text-right">${item.unit_price.toFixed(2)}</span>
                      <span className="w-24 text-right font-semibold">${item.subtotal.toFixed(2)}</span>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleRemoveFromCart(item.product_id)}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t flex justify-end">
                <div className="text-right">
                  <div className="text-2xl font-bold">
                    Total: ${calculateTotal().toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end space-x-2 mt-6">
            <Button
              variant="secondary"
              onClick={() => {
                setIsEditModalOpen(false);
                setEditingSale(null);
                setCart([]);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleUpdateSale} disabled={loading || cart.length === 0}>
              Update Sale
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default Sales;

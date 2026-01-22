import React, { useState, useEffect, useRef } from 'react';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import Table from '../components/Table';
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
      const data = await electronAPI.getSales({ limit: 50 });
      setSales(data);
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

  const salesColumns = [
    { header: 'Date', accessor: 'sale_date' },
    { header: 'Total', accessor: 'total_amount', render: (row) => `$${parseFloat(row.total_amount).toFixed(2)}` },
    { header: 'Created', accessor: 'created_at', render: (row) => new Date(row.created_at).toLocaleString() },
    {
      header: 'Actions',
      accessor: 'actions',
      render: (row) => (
        <div className="flex space-x-2">
          <Button variant="secondary" size="sm" onClick={() => handleEditSale(row)}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => handleDeleteSale(row.id)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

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
              className={`px-4 py-2 font-medium ${
                searchMode === 'category'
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
              className={`px-4 py-2 font-medium ${
                searchMode === 'search'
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

      <div>
        <h2 className="text-xl font-semibold mb-4">Recent Sales</h2>
        {loading && !sales.length ? (
          <div className="text-center py-8">
            <div className="inline-block w-8 h-8 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin"></div>
          </div>
        ) : (
          <Table columns={salesColumns} data={sales} emptyMessage="No sales recorded yet" />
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

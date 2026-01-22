import React, { useState, useEffect } from 'react';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import Table from '../components/Table';
import SearchInput from '../components/SearchInput';
import { electronAPI } from '../utils/electronAPI';

function Products() {
  const [activeTab, setActiveTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isSubcategoryModalOpen, setIsSubcategoryModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    aliases: '',
    category_id: '',
    subcategory_id: '',
    unit: 'piece',
    cost_price: '',
    selling_price: '',
    current_stock: '',
    min_stock_level: '',
    enabled: 1,
  });
  const [stockForm, setStockForm] = useState({
    quantity: '',
    note: '',
  });
  const [categoryForm, setCategoryForm] = useState({ name: '' });
  const [subcategoryForm, setSubcategoryForm] = useState({ name: '', category_id: '' });

  useEffect(() => {
    loadProducts();
    loadCategories();
  }, []);

  useEffect(() => {
    if (selectedCategory) {
      loadSubcategories(selectedCategory);
    } else {
      setSubcategories([]);
    }
  }, [selectedCategory]);

  useEffect(() => {
    if (searchQuery) {
      const filtered = products.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.aliases && p.aliases.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (p.category_name && p.category_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (p.subcategory_name && p.subcategory_name.toLowerCase().includes(searchQuery.toLowerCase()))
      );
      setFilteredProducts(filtered);
    } else {
      setFilteredProducts(products);
    }
  }, [searchQuery, products]);

  useEffect(() => {
    if (formData.category_id) {
      loadSubcategories(formData.category_id);
    } else {
      setSubcategories([]);
      setFormData({ ...formData, subcategory_id: '' });
    }
  }, [formData.category_id]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await electronAPI.getProducts();
      setProducts(data);
      setFilteredProducts(data);
    } catch (error) {
      console.error('Error loading products:', error);
      alert('Failed to load products');
    } finally {
      setLoading(false);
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

  const handleOpenModal = (product = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name || '',
        aliases: product.aliases || '',
        category_id: product.category_id || '',
        subcategory_id: product.subcategory_id || '',
        unit: product.unit || 'piece',
        cost_price: product.cost_price || '',
        selling_price: product.selling_price || '',
        current_stock: product.current_stock || '',
        min_stock_level: product.min_stock_level || '',
        enabled: product.enabled !== undefined ? product.enabled : 1,
      });
      if (product.category_id) {
        loadSubcategories(product.category_id);
      }
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        aliases: '',
        category_id: '',
        subcategory_id: '',
        unit: 'piece',
        cost_price: '',
        selling_price: '',
        current_stock: '',
        min_stock_level: '',
        enabled: 1,
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const productData = {
        name: formData.name,
        aliases: formData.aliases,
        category_id: formData.category_id || null,
        subcategory_id: formData.subcategory_id || null,
        unit: formData.unit,
        cost_price: parseFloat(formData.cost_price) || 0,
        selling_price: parseFloat(formData.selling_price) || 0,
        current_stock: parseFloat(formData.current_stock) || 0,
        min_stock_level: parseFloat(formData.min_stock_level) || 0,
        enabled: formData.enabled ? 1 : 0,
      };

      if (editingProduct) {
        await electronAPI.updateProduct(editingProduct.id, productData);
      } else {
        await electronAPI.createProduct(productData);
      }

      await loadProducts();
      handleCloseModal();
    } catch (error) {
      console.error('Error saving product:', error);
      alert('Failed to save product');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      setLoading(true);
      try {
        await electronAPI.deleteProduct(id);
        await loadProducts();
      } catch (error) {
        console.error('Error deleting product:', error);
        alert('Failed to delete product');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleOpenStockModal = (product) => {
    setSelectedProduct(product);
    setStockForm({
      quantity: product.current_stock || '',
      note: '',
    });
    setIsStockModalOpen(true);
  };

  const handleCloseStockModal = () => {
    setIsStockModalOpen(false);
    setSelectedProduct(null);
  };

  const handleStockCorrection = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;

    setLoading(true);
    try {
      await electronAPI.correctStock(
        selectedProduct.id,
        parseFloat(stockForm.quantity),
        stockForm.note
      );
      await loadProducts();
      handleCloseStockModal();
    } catch (error) {
      console.error('Error correcting stock:', error);
      alert('Failed to correct stock');
    } finally {
      setLoading(false);
    }
  };

  const toggleEnabled = async (product) => {
    setLoading(true);
    try {
      await electronAPI.updateProduct(product.id, {
        ...product,
        enabled: product.enabled ? 0 : 1,
      });
      await loadProducts();
    } catch (error) {
      console.error('Error toggling product:', error);
      alert('Failed to update product');
    } finally {
      setLoading(false);
    }
  };

  // Category Management
  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) {
      alert('Please enter a category name');
      return;
    }
    setLoading(true);
    try {
      await electronAPI.createCategory(categoryForm.name);
      await loadCategories();
      setCategoryForm({ name: '' });
      setIsCategoryModalOpen(false);
    } catch (error) {
      console.error('Error creating category:', error);
      alert('Failed to create category');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async (id) => {
    if (window.confirm('Are you sure? This will remove all subcategories and unlink products from this category.')) {
      setLoading(true);
      try {
        await electronAPI.deleteCategory(id);
        await loadCategories();
        await loadProducts();
      } catch (error) {
        console.error('Error deleting category:', error);
        alert('Failed to delete category');
      } finally {
        setLoading(false);
      }
    }
  };

  // Subcategory Management
  const handleCreateSubcategory = async (e) => {
    e.preventDefault();
    if (!subcategoryForm.name.trim() || !subcategoryForm.category_id) {
      alert('Please enter a subcategory name and select a category');
      return;
    }
    setLoading(true);
    try {
      await electronAPI.createSubcategory(subcategoryForm.name, subcategoryForm.category_id);
      await loadSubcategories(subcategoryForm.category_id);
      setSubcategoryForm({ name: '', category_id: '' });
      setIsSubcategoryModalOpen(false);
    } catch (error) {
      console.error('Error creating subcategory:', error);
      alert('Failed to create subcategory');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSubcategory = async (id) => {
    if (window.confirm('Are you sure? This will unlink products from this subcategory.')) {
      setLoading(true);
      try {
        await electronAPI.deleteSubcategory(id);
        if (selectedCategory) {
          await loadSubcategories(selectedCategory);
        }
        await loadProducts();
      } catch (error) {
        console.error('Error deleting subcategory:', error);
        alert('Failed to delete subcategory');
      } finally {
        setLoading(false);
      }
    }
  };

  const columns = [
    { header: 'Name', accessor: 'name' },
    { header: 'Aliases', accessor: 'aliases' },
    { header: 'Category', accessor: 'category_name', render: (row) => row.category_name || '-' },
    { header: 'Subcategory', accessor: 'subcategory_name', render: (row) => row.subcategory_name || '-' },
    { header: 'Unit', accessor: 'unit' },
    {
      header: 'Stock',
      accessor: 'current_stock',
      render: (row) => (
        <span className={row.current_stock <= row.min_stock_level ? 'text-red-600 font-semibold' : ''}>
          {row.current_stock} {row.unit}
        </span>
      ),
    },
    { header: 'Min Level', accessor: 'min_stock_level' },
    { header: 'Cost Price', accessor: 'cost_price', render: (row) => `$${parseFloat(row.cost_price).toFixed(2)}` },
    { header: 'Selling Price', accessor: 'selling_price', render: (row) => `$${parseFloat(row.selling_price).toFixed(2)}` },
    {
      header: 'Status',
      accessor: 'enabled',
      render: (row) => (
        <span className={row.enabled ? 'text-green-600' : 'text-gray-400'}>
          {row.enabled ? 'Enabled' : 'Disabled'}
        </span>
      ),
    },
    {
      header: 'Actions',
      accessor: 'actions',
      render: (row) => (
        <div className="flex space-x-2">
          <Button variant="secondary" size="sm" onClick={() => handleOpenModal(row)}>
            Edit
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleOpenStockModal(row)}>
            Stock
          </Button>
          <Button
            variant={row.enabled ? 'secondary' : 'success'}
            size="sm"
            onClick={() => toggleEnabled(row)}
          >
            {row.enabled ? 'Disable' : 'Enable'}
          </Button>
          <Button variant="danger" size="sm" onClick={() => handleDelete(row.id)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Products & Categories</h1>
        {activeTab === 'products' && (
          <div className="flex space-x-4">
            <div className="w-64">
              <SearchInput
                placeholder="Search products..."
                onSearch={setSearchQuery}
                suggestions={[]}
              />
            </div>
            <Button onClick={() => handleOpenModal()}>
              + Add Product
            </Button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-md mb-6">
        <div className="border-b">
          <div className="flex space-x-1">
            <button
              onClick={() => setActiveTab('products')}
              className={`px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === 'products'
                  ? 'bg-gray-100 border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Products
            </button>
            <button
              onClick={() => setActiveTab('categories')}
              className={`px-4 py-3 text-sm font-medium transition-colors ${
                activeTab === 'categories'
                  ? 'bg-gray-100 border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Categories
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'products' && (
        <>
          {loading && !products.length ? (
            <div className="text-center py-8">
              <div className="inline-block w-8 h-8 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin"></div>
            </div>
          ) : (
            <Table columns={columns} data={filteredProducts} emptyMessage="No products found" />
          )}
        </>
      )}

      {activeTab === 'categories' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Categories</h2>
              <Button onClick={() => setIsCategoryModalOpen(true)}>
                + Add Category
              </Button>
            </div>
            <div className="space-y-2">
              {categories.map((category) => (
                <div
                  key={category.id}
                  className="flex items-center justify-between p-4 border rounded hover:bg-gray-50"
                >
                  <div className="flex items-center space-x-4">
                    <span className="font-medium text-lg">{category.name}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedCategory(category.id);
                        loadSubcategories(category.id);
                      }}
                    >
                      Manage Subcategories
                    </Button>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDeleteCategory(category.id)}
                  >
                    Delete
                  </Button>
                </div>
              ))}
              {categories.length === 0 && (
                <div className="text-center py-8 text-gray-500">No categories yet</div>
              )}
            </div>
          </div>

          {selectedCategory && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">
                  Subcategories - {categories.find(c => c.id === selectedCategory)?.name}
                </h2>
                <div className="flex space-x-2">
                  <Button variant="secondary" onClick={() => setSelectedCategory(null)}>
                    Back
                  </Button>
                  <Button onClick={() => {
                    setSubcategoryForm({ name: '', category_id: selectedCategory });
                    setIsSubcategoryModalOpen(true);
                  }}>
                    + Add Subcategory
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                {subcategories.map((subcategory) => (
                  <div
                    key={subcategory.id}
                    className="flex items-center justify-between p-4 border rounded hover:bg-gray-50"
                  >
                    <span className="font-medium">{subcategory.name}</span>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDeleteSubcategory(subcategory.id)}
                    >
                      Delete
                    </Button>
                  </div>
                ))}
                {subcategories.length === 0 && (
                  <div className="text-center py-8 text-gray-500">No subcategories yet</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Product Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingProduct ? 'Edit Product' : 'Add Product'}
        size="md"
      >
        <form onSubmit={handleSubmit}>
          <Input
            label="Product Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            autoFocus
          />
          <Input
            label="Aliases (comma-separated)"
            value={formData.aliases}
            onChange={(e) => setFormData({ ...formData, aliases: e.target.value })}
            placeholder="e.g., cola, coke, soft drink"
          />
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Category
            </label>
            <select
              value={formData.category_id}
              onChange={(e) => setFormData({ ...formData, category_id: e.target.value, subcategory_id: '' })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">None</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          {formData.category_id && subcategories.length > 0 && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Subcategory
              </label>
              <select
                value={formData.subcategory_id}
                onChange={(e) => setFormData({ ...formData, subcategory_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">None</option>
                {subcategories.map((subcat) => (
                  <option key={subcat.id} value={subcat.id}>
                    {subcat.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Unit <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.unit}
              onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="piece">Piece</option>
              <option value="kg">Kilogram (kg)</option>
              <option value="liter">Liter</option>
            </select>
          </div>
          <Input
            label="Cost Price"
            type="number"
            step="0.01"
            min="0"
            value={formData.cost_price}
            onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
            required
          />
          <Input
            label="Selling Price"
            type="number"
            step="0.01"
            min="0"
            value={formData.selling_price}
            onChange={(e) => setFormData({ ...formData, selling_price: e.target.value })}
            required
          />
          <Input
            label="Current Stock"
            type="number"
            step="0.01"
            min="0"
            value={formData.current_stock}
            onChange={(e) => setFormData({ ...formData, current_stock: e.target.value })}
            required
          />
          <Input
            label="Minimum Stock Level"
            type="number"
            step="0.01"
            min="0"
            value={formData.min_stock_level}
            onChange={(e) => setFormData({ ...formData, min_stock_level: e.target.value })}
            required
          />
          <div className="mb-4">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.enabled === 1}
                onChange={(e) => setFormData({ ...formData, enabled: e.target.checked ? 1 : 0 })}
                className="mr-2"
              />
              <span className="text-sm font-medium text-gray-700">Enabled</span>
            </label>
          </div>
          <div className="flex justify-end space-x-2 mt-6">
            <Button type="button" variant="secondary" onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {editingProduct ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Stock Correction Modal */}
      <Modal
        isOpen={isStockModalOpen}
        onClose={handleCloseStockModal}
        title={`Stock Correction - ${selectedProduct?.name || ''}`}
        size="sm"
      >
        <form onSubmit={handleStockCorrection}>
          <Input
            label="New Stock Quantity"
            type="number"
            step="0.01"
            value={stockForm.quantity}
            onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })}
            required
            autoFocus
          />
          <Input
            label="Note"
            value={stockForm.note}
            onChange={(e) => setStockForm({ ...stockForm, note: e.target.value })}
            placeholder="Reason for correction..."
          />
          <div className="flex justify-end space-x-2 mt-6">
            <Button type="button" variant="secondary" onClick={handleCloseStockModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              Update Stock
            </Button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setCategoryForm({ name: '' });
        }}
        title="Add Category"
        size="sm"
      >
        <form onSubmit={handleCreateCategory}>
          <Input
            label="Category Name"
            value={categoryForm.name}
            onChange={(e) => setCategoryForm({ name: e.target.value })}
            required
            autoFocus
          />
          <div className="flex justify-end space-x-2 mt-6">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsCategoryModalOpen(false);
                setCategoryForm({ name: '' });
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              Create
            </Button>
          </div>
        </form>
      </Modal>

      {/* Subcategory Modal */}
      <Modal
        isOpen={isSubcategoryModalOpen}
        onClose={() => {
          setIsSubcategoryModalOpen(false);
          setSubcategoryForm({ name: '', category_id: '' });
        }}
        title="Add Subcategory"
        size="sm"
      >
        <form onSubmit={handleCreateSubcategory}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Category <span className="text-red-500">*</span>
            </label>
            <select
              value={subcategoryForm.category_id}
              onChange={(e) => setSubcategoryForm({ ...subcategoryForm, category_id: e.target.value })}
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
          <Input
            label="Subcategory Name"
            value={subcategoryForm.name}
            onChange={(e) => setSubcategoryForm({ ...subcategoryForm, name: e.target.value })}
            required
            autoFocus
          />
          <div className="flex justify-end space-x-2 mt-6">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsSubcategoryModalOpen(false);
                setSubcategoryForm({ name: '', category_id: '' });
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default Products;

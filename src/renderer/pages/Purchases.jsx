import React, { useState, useEffect } from 'react';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import Table from '../components/Table';
import SearchInput from '../components/SearchInput';
import { electronAPI } from '../utils/electronAPI';

function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [products, setProducts] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    supplier_name: '',
    purchase_date: new Date().toISOString().split('T')[0],
  });
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadPurchases();
    loadProducts();
  }, []);

  useEffect(() => {
    if (searchQuery.length > 0) {
      handleProductSearch(searchQuery);
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  const loadPurchases = async () => {
    setLoading(true);
    try {
      const data = await electronAPI.getPurchases({ limit: 50 });
      setPurchases(data);
    } catch (error) {
      console.error('Error loading purchases:', error);
      alert('Failed to load purchases');
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const data = await electronAPI.getProducts();
      setProducts(data);
    } catch (error) {
      console.error('Error loading products:', error);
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

  const handleOpenModal = (purchase = null) => {
    if (purchase) {
      loadPurchaseDetails(purchase);
    } else {
      setEditingPurchase(null);
      setFormData({
        supplier_name: '',
        purchase_date: new Date().toISOString().split('T')[0],
      });
      setCart([]);
      setIsModalOpen(true);
    }
  };

  const loadPurchaseDetails = async (purchase) => {
    setLoading(true);
    try {
      const fullPurchase = await electronAPI.getPurchase(purchase.id);
      setEditingPurchase(fullPurchase);
      setFormData({
        supplier_name: fullPurchase.supplier_name,
        purchase_date: fullPurchase.purchase_date,
      });
      setCart(fullPurchase.items.map(item => ({
        product_id: item.product_id,
        product_name: item.product_name,
        product_unit: item.product_unit,
        quantity: item.quantity,
        cost_price: item.cost_price,
        subtotal: item.subtotal,
      })));
      setIsModalOpen(true);
    } catch (error) {
      console.error('Error loading purchase:', error);
      alert('Failed to load purchase details');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingPurchase(null);
    setCart([]);
    setSearchQuery('');
  };

  const handleAddToCart = (product) => {
    const existingItem = cart.find(item => item.product_id === product.id);
    
    if (existingItem) {
      setCart(cart.map(item =>
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + 1, subtotal: (item.quantity + 1) * item.cost_price }
          : item
      ));
    } else {
      setCart([...cart, {
        product_id: product.id,
        product_name: product.name,
        product_unit: product.unit,
        quantity: 1,
        cost_price: product.cost_price || 0,
        subtotal: product.cost_price || 0,
      }]);
    }
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleUpdateQuantity = (productId, newQuantity) => {
    if (newQuantity <= 0) {
      handleRemoveFromCart(productId);
      return;
    }
    setCart(cart.map(item =>
      item.product_id === productId
        ? { ...item, quantity: parseFloat(newQuantity), subtotal: parseFloat(newQuantity) * item.cost_price }
        : item
    ));
  };

  const handleUpdateCostPrice = (productId, newCostPrice) => {
    setCart(cart.map(item =>
      item.product_id === productId
        ? { ...item, cost_price: parseFloat(newCostPrice) || 0, subtotal: item.quantity * (parseFloat(newCostPrice) || 0) }
        : item
    ));
  };

  const handleRemoveFromCart = (productId) => {
    setCart(cart.filter(item => item.product_id !== productId));
  };

  const calculateTotal = () => {
    return cart.reduce((sum, item) => sum + item.subtotal, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      alert('Please add at least one item to the purchase');
      return;
    }

    setLoading(true);
    try {
      const purchaseData = {
        supplier_name: formData.supplier_name,
        purchase_date: formData.purchase_date,
        items: cart,
      };

      if (editingPurchase) {
        await electronAPI.updatePurchase(editingPurchase.id, purchaseData);
      } else {
        await electronAPI.createPurchase(purchaseData);
      }

      await loadPurchases();
      await loadProducts();
      handleCloseModal();
    } catch (error) {
      console.error('Error saving purchase:', error);
      alert('Failed to save purchase. ' + (error.message || ''));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this purchase? This will reverse inventory changes.')) {
      return;
    }

    setLoading(true);
    try {
      await electronAPI.deletePurchase(id);
      await loadPurchases();
      await loadProducts();
    } catch (error) {
      console.error('Error deleting purchase:', error);
      alert('Failed to delete purchase');
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    { header: 'Date', accessor: 'purchase_date' },
    { header: 'Supplier', accessor: 'supplier_name' },
    { header: 'Created', accessor: 'created_at', render: (row) => new Date(row.created_at).toLocaleString() },
    {
      header: 'Actions',
      accessor: 'actions',
      render: (row) => (
        <div className="flex space-x-2">
          <Button variant="secondary" size="sm" onClick={() => handleOpenModal(row)}>
            Edit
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
        <h1 className="text-3xl font-bold text-gray-900">Purchases</h1>
        <Button onClick={() => handleOpenModal()}>
          + Record Purchase
        </Button>
      </div>

      {loading && !purchases.length ? (
        <div className="text-center py-8">
          <div className="inline-block w-8 h-8 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : (
        <Table columns={columns} data={purchases} emptyMessage="No purchases recorded yet" />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingPurchase ? 'Edit Purchase' : 'Record Purchase'}
        size="lg"
      >
        <form onSubmit={handleSubmit}>
          <Input
            label="Supplier Name"
            value={formData.supplier_name}
            onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
            required
            autoFocus
          />
          <Input
            type="date"
            label="Purchase Date"
            value={formData.purchase_date}
            onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
            required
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
            <div className="border rounded-lg p-4 mb-4">
              <h3 className="font-semibold mb-3">Items</h3>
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
                      <div className="flex items-center space-x-2">
                        <label className="text-sm">Cost:</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.cost_price}
                          onChange={(e) => handleUpdateCostPrice(item.product_id, e.target.value)}
                          className="w-24 px-2 py-1 border rounded"
                        />
                      </div>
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
            <Button type="button" variant="secondary" onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || cart.length === 0}>
              {editingPurchase ? 'Update' : 'Save'} Purchase
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default Purchases;

const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Categories
  getCategories: () => ipcRenderer.invoke('categories:getAll'),
  createCategory: (name) => ipcRenderer.invoke('categories:create', name),
  deleteCategory: (id) => ipcRenderer.invoke('categories:delete', id),
  
  // Subcategories
  getSubcategoriesByCategory: (categoryId) => ipcRenderer.invoke('subcategories:getByCategory', categoryId),
  createSubcategory: (name, categoryId) => ipcRenderer.invoke('subcategories:create', name, categoryId),
  deleteSubcategory: (id) => ipcRenderer.invoke('subcategories:delete', id),
  
  // Products
  getProducts: () => ipcRenderer.invoke('products:getAll'),
  getProduct: (id) => ipcRenderer.invoke('products:get', id),
  createProduct: (product) => ipcRenderer.invoke('products:create', product),
  updateProduct: (id, product) => ipcRenderer.invoke('products:update', id, product),
  deleteProduct: (id) => ipcRenderer.invoke('products:delete', id),
  searchProducts: (query) => ipcRenderer.invoke('products:search', query),
  getProductsByCategory: (categoryId) => ipcRenderer.invoke('products:getByCategory', categoryId),
  getProductsBySubcategory: (subcategoryId) => ipcRenderer.invoke('products:getBySubcategory', subcategoryId),
  correctStock: (productId, quantity, note) => ipcRenderer.invoke('products:correctStock', productId, quantity, note),

  // Sales
  getSales: (filters) => ipcRenderer.invoke('sales:getAll', filters),
  getSale: (id) => ipcRenderer.invoke('sales:get', id),
  createSale: (sale) => ipcRenderer.invoke('sales:create', sale),
  updateSale: (id, sale) => ipcRenderer.invoke('sales:update', id, sale),
  deleteSale: (id) => ipcRenderer.invoke('sales:delete', id),

  // Purchases
  getPurchases: (filters) => ipcRenderer.invoke('purchases:getAll', filters),
  getPurchase: (id) => ipcRenderer.invoke('purchases:get', id),
  createPurchase: (purchase) => ipcRenderer.invoke('purchases:create', purchase),
  updatePurchase: (id, purchase) => ipcRenderer.invoke('purchases:update', id, purchase),
  deletePurchase: (id) => ipcRenderer.invoke('purchases:delete', id),

  // Reports
  getDailyStats: (date) => ipcRenderer.invoke('reports:dailyStats', date),
  getSalesTrend: (startDate, endDate, period) => ipcRenderer.invoke('reports:salesTrend', startDate, endDate, period),
  getProfitTrend: (startDate, endDate, period) => ipcRenderer.invoke('reports:profitTrend', startDate, endDate, period),
  getCategorySales: (startDate, endDate) => ipcRenderer.invoke('reports:categorySales', startDate, endDate),
  getTopItems: (startDate, endDate, limit) => ipcRenderer.invoke('reports:topItems', startDate, endDate, limit),
  getDeadStock: (startDate, endDate) => ipcRenderer.invoke('reports:deadStock', startDate, endDate),
  getLowStock: () => ipcRenderer.invoke('reports:lowStock'),
  getInventoryHistory: (filters) => ipcRenderer.invoke('reports:inventoryHistory', filters),
});

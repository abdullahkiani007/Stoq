// Safe wrapper for electronAPI that handles cases when it's not available
const mockFunction = (name) => {
  return () => Promise.reject(new Error(`electronAPI.${name} is not available. Please run this app in Electron.`));
};

// Helper to get function from window.electronAPI or use mock
const getAPIFunction = (name) => {
  if (window.electronAPI && typeof window.electronAPI[name] === 'function') {
    return window.electronAPI[name];
  }
  return mockFunction(name);
};

// Export electronAPI with all functions, using real ones if available
export const electronAPI = {
  // Categories
  getCategories: getAPIFunction('getCategories'),
  createCategory: getAPIFunction('createCategory'),
  deleteCategory: getAPIFunction('deleteCategory'),
  // Subcategories
  getSubcategoriesByCategory: getAPIFunction('getSubcategoriesByCategory'),
  createSubcategory: getAPIFunction('createSubcategory'),
  deleteSubcategory: getAPIFunction('deleteSubcategory'),
  // Products
  getProducts: getAPIFunction('getProducts'),
  getProduct: getAPIFunction('getProduct'),
  createProduct: getAPIFunction('createProduct'),
  updateProduct: getAPIFunction('updateProduct'),
  deleteProduct: getAPIFunction('deleteProduct'),
  searchProducts: getAPIFunction('searchProducts'),
  getProductsByCategory: getAPIFunction('getProductsByCategory'),
  getProductsBySubcategory: getAPIFunction('getProductsBySubcategory'),
  correctStock: getAPIFunction('correctStock'),
  
  // Sales
  getSales: getAPIFunction('getSales'),
  getSale: getAPIFunction('getSale'),
  createSale: getAPIFunction('createSale'),
  updateSale: getAPIFunction('updateSale'),
  deleteSale: getAPIFunction('deleteSale'),
  
  // Purchases
  getPurchases: getAPIFunction('getPurchases'),
  getPurchase: getAPIFunction('getPurchase'),
  createPurchase: getAPIFunction('createPurchase'),
  updatePurchase: getAPIFunction('updatePurchase'),
  deletePurchase: getAPIFunction('deletePurchase'),
  
  // Reports
  getDailyStats: getAPIFunction('getDailyStats'),
  getSalesTrend: getAPIFunction('getSalesTrend'),
  getProfitTrend: getAPIFunction('getProfitTrend'),
  getCategorySales: getAPIFunction('getCategorySales'),
  getTopItems: getAPIFunction('getTopItems'),
  getDeadStock: getAPIFunction('getDeadStock'),
  getLowStock: getAPIFunction('getLowStock'),
  getInventoryHistory: getAPIFunction('getInventoryHistory'),
};

if (!window.electronAPI) {
  console.warn('electronAPI is not available. Make sure you are running in Electron.');
}

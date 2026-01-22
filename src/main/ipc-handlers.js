const { ipcMain } = require('electron');
const db = require('./database');

function setupIpcHandlers() {
  // Categories
  ipcMain.handle('categories:getAll', async () => {
    return await db.getAllCategories();
  });

  ipcMain.handle('categories:create', async (event, name) => {
    return await db.createCategory(name);
  });

  ipcMain.handle('categories:delete', async (event, id) => {
    return await db.deleteCategory(id);
  });

  // Subcategories
  ipcMain.handle('subcategories:getByCategory', async (event, categoryId) => {
    return await db.getSubcategoriesByCategory(categoryId);
  });

  ipcMain.handle('subcategories:create', async (event, name, categoryId) => {
    return await db.createSubcategory(name, categoryId);
  });

  ipcMain.handle('subcategories:delete', async (event, id) => {
    return await db.deleteSubcategory(id);
  });

  // Products
  ipcMain.handle('products:getAll', async () => {
    return await db.getAllProducts();
  });

  ipcMain.handle('products:get', async (event, id) => {
    return await db.getProduct(id);
  });

  ipcMain.handle('products:search', async (event, query) => {
    return await db.searchProducts(query);
  });

  ipcMain.handle('products:getByCategory', async (event, categoryId) => {
    return await db.getProductsByCategory(categoryId);
  });

  ipcMain.handle('products:getBySubcategory', async (event, subcategoryId) => {
    return await db.getProductsBySubcategory(subcategoryId);
  });

  ipcMain.handle('products:create', async (event, product) => {
    return await db.createProduct(product);
  });

  ipcMain.handle('products:update', async (event, id, product) => {
    return await db.updateProduct(id, product);
  });

  ipcMain.handle('products:delete', async (event, id) => {
    return await db.deleteProduct(id);
  });

  ipcMain.handle('products:correctStock', async (event, productId, quantity, note) => {
    return await db.correctStock(productId, quantity, note);
  });

  // Sales
  ipcMain.handle('sales:getAll', async (event, filters) => {
    return await db.getAllSales(filters);
  });

  ipcMain.handle('sales:get', async (event, id) => {
    return await db.getSale(id);
  });

  ipcMain.handle('sales:create', async (event, sale) => {
    return await db.createSale(sale);
  });

  ipcMain.handle('sales:update', async (event, id, sale) => {
    return await db.updateSale(id, sale);
  });

  ipcMain.handle('sales:delete', async (event, id) => {
    return await db.deleteSale(id);
  });

  // Purchases
  ipcMain.handle('purchases:getAll', async (event, filters) => {
    return await db.getAllPurchases(filters);
  });

  ipcMain.handle('purchases:get', async (event, id) => {
    return await db.getPurchase(id);
  });

  ipcMain.handle('purchases:create', async (event, purchase) => {
    return await db.createPurchase(purchase);
  });

  ipcMain.handle('purchases:update', async (event, id, purchase) => {
    return await db.updatePurchase(id, purchase);
  });

  ipcMain.handle('purchases:delete', async (event, id) => {
    return await db.deletePurchase(id);
  });

  // Reports
  ipcMain.handle('reports:dailyStats', async (event, date) => {
    return await db.getDailyStats(date);
  });

  ipcMain.handle('reports:salesTrend', async (event, startDate, endDate, period) => {
    return await db.getSalesTrend(startDate, endDate, period);
  });

  ipcMain.handle('reports:profitTrend', async (event, startDate, endDate, period) => {
    return await db.getProfitTrend(startDate, endDate, period);
  });

  ipcMain.handle('reports:categorySales', async (event, startDate, endDate) => {
    return await db.getCategorySales(startDate, endDate);
  });

  ipcMain.handle('reports:topItems', async (event, startDate, endDate, limit) => {
    return await db.getTopItems(startDate, endDate, limit);
  });

  ipcMain.handle('reports:deadStock', async (event, startDate, endDate) => {
    return await db.getDeadStock(startDate, endDate);
  });

  ipcMain.handle('reports:lowStock', async () => {
    return await db.getLowStock();
  });

  ipcMain.handle('reports:inventoryHistory', async (event, filters) => {
    return await db.getInventoryHistory(filters);
  });
}

module.exports = { setupIpcHandlers };

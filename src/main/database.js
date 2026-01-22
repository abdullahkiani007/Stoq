const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { app } = require('electron');

let db = null;

function getDbPath() {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'store.db');
}

function initDatabase() {
  return new Promise((resolve, reject) => {
    const dbPath = getDbPath();
    db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        reject(err);
        return;
      }
      console.log('Connected to SQLite database');
      enableWAL();
      createTables().then(resolve).catch(reject);
    });
  });
}

function enableWAL() {
  db.run('PRAGMA journal_mode = WAL;', (err) => {
    if (err) {
      console.error('Error enabling WAL mode:', err);
    }
  });
}

function migrateDatabase() {
  return new Promise((resolve, reject) => {
    // Check if products table exists and has old schema (category column) and migrate
    db.all("PRAGMA table_info(products)", (err, rows) => {
      if (err) {
        // Table doesn't exist yet, that's fine
        resolve();
        return;
      }
      
      if (rows.length === 0) {
        // Table doesn't exist
        resolve();
        return;
      }
      
      // Check if category_id column exists
      const hasCategoryId = rows.some(col => col.name === 'category_id');
      const hasOldCategory = rows.some(col => col.name === 'category');
      
      if (!hasCategoryId && hasOldCategory) {
        console.log('Migrating products table to new schema...');
        // SQLite doesn't support DROP COLUMN, so we need to recreate the table
        db.serialize(() => {
          db.run('BEGIN TRANSACTION');
          
          // Create new table with new schema
          db.run(`
            CREATE TABLE products_new (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL,
              aliases TEXT,
              category_id INTEGER,
              subcategory_id INTEGER,
              unit TEXT NOT NULL DEFAULT 'piece',
              cost_price REAL NOT NULL DEFAULT 0,
              selling_price REAL NOT NULL DEFAULT 0,
              current_stock REAL NOT NULL DEFAULT 0,
              min_stock_level REAL NOT NULL DEFAULT 0,
              enabled INTEGER NOT NULL DEFAULT 1,
              created_at TEXT DEFAULT CURRENT_TIMESTAMP,
              updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
              FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE SET NULL
            )
          `, (err) => {
            if (err) {
              db.run('ROLLBACK');
              reject(err);
              return;
            }
            
            // Copy data from old table (ignoring old category column)
            db.run(`
              INSERT INTO products_new (id, name, aliases, unit, cost_price, selling_price, current_stock, min_stock_level, enabled, created_at, updated_at)
              SELECT id, name, aliases, unit, cost_price, selling_price, current_stock, min_stock_level, enabled, created_at, updated_at
              FROM products
            `, (err) => {
              if (err) {
                db.run('ROLLBACK');
                reject(err);
                return;
              }
              
              // Drop old table
              db.run('DROP TABLE products', (err) => {
                if (err) {
                  db.run('ROLLBACK');
                  reject(err);
                  return;
                }
                
                // Rename new table
                db.run('ALTER TABLE products_new RENAME TO products', (err) => {
                  if (err) {
                    db.run('ROLLBACK');
                    reject(err);
                    return;
                  }
                  
                  db.run('COMMIT', (err) => {
                    if (err) reject(err);
                    else {
                      console.log('Migration completed successfully');
                      resolve();
                    }
                  });
                });
              });
            });
          });
        });
      } else {
        resolve();
      }
    });
  });
}

function createTables() {
  return new Promise((resolve, reject) => {
    const queries = [
      `CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS subcategories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category_id INTEGER NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
        UNIQUE(name, category_id)
      )`,
      `CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        aliases TEXT,
        category_id INTEGER,
        subcategory_id INTEGER,
        unit TEXT NOT NULL DEFAULT 'piece',
        cost_price REAL NOT NULL DEFAULT 0,
        selling_price REAL NOT NULL DEFAULT 0,
        current_stock REAL NOT NULL DEFAULT 0,
        min_stock_level REAL NOT NULL DEFAULT 0,
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
        FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE SET NULL
      )`,
      `CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_date TEXT NOT NULL,
        total_amount REAL NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity REAL NOT NULL,
        unit_price REAL NOT NULL,
        subtotal REAL NOT NULL,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )`,
      `CREATE TABLE IF NOT EXISTS purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        supplier_name TEXT NOT NULL,
        purchase_date TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS purchase_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        purchase_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity REAL NOT NULL,
        cost_price REAL NOT NULL,
        subtotal REAL NOT NULL,
        FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )`,
      `CREATE TABLE IF NOT EXISTS inventory_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        movement_type TEXT NOT NULL,
        quantity_change REAL NOT NULL,
        reference_id INTEGER,
        reference_type TEXT NOT NULL,
        note TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )`,
    ];

    db.serialize(() => {
      queries.forEach((query, index) => {
        db.run(query, (err) => {
          if (err) {
            console.error(`Error creating table ${index}:`, err);
            reject(err);
            return;
          }
          if (index === queries.length - 1) {
            // After tables are created, run migration if needed
            migrateDatabase()
              .then(() => {
                // Create indexes after migration
                createIndexes().then(resolve).catch(reject);
              })
              .catch(reject);
          }
        });
      });
    });
  });
}

function createIndexes() {
  return new Promise((resolve, reject) => {
    const indexQueries = [
      `CREATE INDEX IF NOT EXISTS idx_products_name ON products(name)`,
      `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id)`,
      `CREATE INDEX IF NOT EXISTS idx_products_subcategory ON products(subcategory_id)`,
      `CREATE INDEX IF NOT EXISTS idx_subcategories_category ON subcategories(category_id)`,
      `CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date)`,
      `CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id)`,
      `CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(purchase_date)`,
      `CREATE INDEX IF NOT EXISTS idx_inventory_product ON inventory_movements(product_id)`,
    ];

    db.serialize(() => {
      let completed = 0;
      indexQueries.forEach((query) => {
        db.run(query, (err) => {
          if (err) {
            console.warn(`Warning creating index: ${err.message}`);
          }
          completed++;
          if (completed === indexQueries.length) {
            resolve();
          }
        });
      });
    });
  });
}

function runTransaction(callback) {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      callback(db, (err, result) => {
        if (err) {
          db.run('ROLLBACK', () => {
            reject(err);
          });
        } else {
          db.run('COMMIT', () => {
            resolve(result);
          });
        }
      });
    });
  });
}

// Categories
function getAllCategories() {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM categories ORDER BY name', (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function createCategory(name) {
  return new Promise((resolve, reject) => {
    db.run('INSERT INTO categories (name) VALUES (?)', [name], function (err) {
      if (err) reject(err);
      else resolve(this.lastID);
    });
  });
}

function deleteCategory(id) {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM categories WHERE id = ?', [id], function (err) {
      if (err) reject(err);
      else resolve(this.changes);
    });
  });
}

// Subcategories
function getSubcategoriesByCategory(categoryId) {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM subcategories WHERE category_id = ? ORDER BY name', [categoryId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function createSubcategory(name, categoryId) {
  return new Promise((resolve, reject) => {
    db.run('INSERT INTO subcategories (name, category_id) VALUES (?, ?)', [name, categoryId], function (err) {
      if (err) reject(err);
      else resolve(this.lastID);
    });
  });
}

function deleteSubcategory(id) {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM subcategories WHERE id = ?', [id], function (err) {
      if (err) reject(err);
      else resolve(this.changes);
    });
  });
}

// Products
function getAllProducts() {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT p.*, 
              c.name as category_name,
              s.name as subcategory_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN subcategories s ON p.subcategory_id = s.id
       ORDER BY p.name`,
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getProduct(id) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT p.*, 
              c.name as category_name,
              c.id as category_id,
              s.name as subcategory_name,
              s.id as subcategory_id
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN subcategories s ON p.subcategory_id = s.id
       WHERE p.id = ?`,
      [id],
      (err, row) => {
        if (err) reject(err);
        else resolve(row);
      }
    );
  });
}

function searchProducts(query) {
  return new Promise((resolve, reject) => {
    const searchTerm = `%${query}%`;
    db.all(
      `SELECT p.*, 
              c.name as category_name,
              c.id as category_id,
              s.name as subcategory_name,
              s.id as subcategory_id
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN subcategories s ON p.subcategory_id = s.id
       WHERE p.enabled = 1 AND (
         p.name LIKE ? OR 
         p.aliases LIKE ? OR
         c.name LIKE ? OR
         s.name LIKE ?
       )
       ORDER BY p.name`,
      [searchTerm, searchTerm, searchTerm, searchTerm],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getProductsByCategory(categoryId) {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT p.*, 
              c.name as category_name,
              s.name as subcategory_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN subcategories s ON p.subcategory_id = s.id
       WHERE p.enabled = 1 AND p.category_id = ? AND p.subcategory_id IS NULL
       ORDER BY p.name`,
      [categoryId],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getProductsBySubcategory(subcategoryId) {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT p.*, 
              c.name as category_name,
              s.name as subcategory_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN subcategories s ON p.subcategory_id = s.id
       WHERE p.enabled = 1 AND p.subcategory_id = ?
       ORDER BY p.name`,
      [subcategoryId],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function createProduct(product) {
  return new Promise((resolve, reject) => {
    const {
      name,
      aliases = '',
      category_id = null,
      subcategory_id = null,
      unit = 'piece',
      cost_price = 0,
      selling_price = 0,
      current_stock = 0,
      min_stock_level = 0,
      enabled = 1,
    } = product;

    db.run(
      `INSERT INTO products (name, aliases, category_id, subcategory_id, unit, cost_price, selling_price, current_stock, min_stock_level, enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, aliases, category_id, subcategory_id, unit, cost_price, selling_price, current_stock, min_stock_level, enabled],
      function (err) {
        if (err) reject(err);
        else resolve(this.lastID);
      }
    );
  });
}

function updateProduct(id, product) {
  return new Promise((resolve, reject) => {
    const {
      name,
      aliases,
      category_id = null,
      subcategory_id = null,
      unit,
      cost_price,
      selling_price,
      current_stock,
      min_stock_level,
      enabled,
    } = product;

    db.run(
      `UPDATE products 
       SET name = ?, aliases = ?, category_id = ?, subcategory_id = ?, unit = ?, cost_price = ?, 
           selling_price = ?, current_stock = ?, min_stock_level = ?, enabled = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [name, aliases, category_id, subcategory_id, unit, cost_price, selling_price, current_stock, min_stock_level, enabled, id],
      function (err) {
        if (err) reject(err);
        else resolve(this.changes);
      }
    );
  });
}

function deleteProduct(id) {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM products WHERE id = ?', [id], function (err) {
      if (err) reject(err);
      else resolve(this.changes);
    });
  });
}

function updateProductStock(productId, quantityChange) {
  return new Promise((resolve, reject) => {
    db.run(
      'UPDATE products SET current_stock = current_stock + ? WHERE id = ?',
      [quantityChange, productId],
      function (err) {
        if (err) reject(err);
        else resolve(this.changes);
      }
    );
  });
}

function logInventoryMovement(movement) {
  return new Promise((resolve, reject) => {
    const {
      product_id,
      movement_type,
      quantity_change,
      reference_id = null,
      reference_type,
      note = null,
    } = movement;

    db.run(
      `INSERT INTO inventory_movements (product_id, movement_type, quantity_change, reference_id, reference_type, note)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [product_id, movement_type, quantity_change, reference_id, reference_type, note],
      function (err) {
        if (err) reject(err);
        else resolve(this.lastID);
      }
    );
  });
}

function correctStock(productId, newQuantity, note) {
  return runTransaction((db, callback) => {
    // Get current stock
    db.get('SELECT current_stock FROM products WHERE id = ?', [productId], (err, product) => {
      if (err) {
        callback(err);
        return;
      }

      const quantityChange = newQuantity - product.current_stock;

      // Update stock
      db.run(
        'UPDATE products SET current_stock = ? WHERE id = ?',
        [newQuantity, productId],
        (err) => {
          if (err) {
            callback(err);
            return;
          }

          // Log movement
          logInventoryMovement({
            product_id: productId,
            movement_type: 'correction',
            quantity_change: quantityChange,
            reference_type: 'manual',
            note: note,
          })
            .then(() => callback(null, { success: true }))
            .catch(callback);
        }
      );
    });
  });
}

// Sales
function getAllSales(filters = {}) {
  return new Promise((resolve, reject) => {
    let query = 'SELECT * FROM sales';
    const params = [];

    if (filters.startDate && filters.endDate) {
      query += ' WHERE sale_date BETWEEN ? AND ?';
      params.push(filters.startDate, filters.endDate);
    } else if (filters.startDate) {
      query += ' WHERE sale_date >= ?';
      params.push(filters.startDate);
    } else if (filters.endDate) {
      query += ' WHERE sale_date <= ?';
      params.push(filters.endDate);
    }

    query += ' ORDER BY sale_date DESC, created_at DESC LIMIT ?';
    params.push(filters.limit || 100);

    db.all(query, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getSale(id) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM sales WHERE id = ?', [id], (err, sale) => {
      if (err) {
        reject(err);
        return;
      }
      if (!sale) {
        resolve(null);
        return;
      }

      db.all(
        `SELECT si.*, p.name as product_name, p.unit as product_unit
         FROM sale_items si
         JOIN products p ON si.product_id = p.id
         WHERE si.sale_id = ?`,
        [id],
        (err, items) => {
          if (err) reject(err);
          else {
            sale.items = items;
            resolve(sale);
          }
        }
      );
    });
  });
}

function createSale(sale) {
  return runTransaction((db, callback) => {
    const { sale_date, items } = sale;
    let totalAmount = 0;

    // Calculate total
    items.forEach((item) => {
      totalAmount += item.subtotal;
    });

    // Insert sale
    db.run(
      'INSERT INTO sales (sale_date, total_amount) VALUES (?, ?)',
      [sale_date, totalAmount],
      function (err) {
        if (err) {
          callback(err);
          return;
        }

        const saleId = this.lastID;
        let itemsProcessed = 0;

        if (items.length === 0) {
          callback(null, saleId);
          return;
        }

        // Insert sale items and update inventory
        items.forEach((item) => {
          db.run(
            'INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)',
            [saleId, item.product_id, item.quantity, item.unit_price, item.subtotal],
            (err) => {
              if (err) {
                callback(err);
                return;
              }

              // Update product stock
              db.run(
                'UPDATE products SET current_stock = current_stock - ? WHERE id = ?',
                [item.quantity, item.product_id],
                (err) => {
                  if (err) {
                    callback(err);
                    return;
                  }

                  // Log inventory movement
                  db.run(
                    `INSERT INTO inventory_movements (product_id, movement_type, quantity_change, reference_id, reference_type)
                     VALUES (?, 'sale', ?, ?, 'sale')`,
                    [item.product_id, -item.quantity, saleId],
                    (err) => {
                      if (err) {
                        callback(err);
                        return;
                      }

                      itemsProcessed++;
                      if (itemsProcessed === items.length) {
                        callback(null, saleId);
                      }
                    }
                  );
                }
              );
            }
          );
        });
      }
    );
  });
}

function updateSale(id, sale) {
  return runTransaction((db, callback) => {
    // Get old sale data
    getSale(id)
      .then((oldSale) => {
        if (!oldSale) {
          callback(new Error('Sale not found'));
          return;
        }

        // Reverse old inventory changes
        oldSale.items.forEach((item) => {
          db.run(
            'UPDATE products SET current_stock = current_stock + ? WHERE id = ?',
            [item.quantity, item.product_id],
            (err) => {
              if (err) {
                callback(err);
                return;
              }

              db.run(
                `INSERT INTO inventory_movements (product_id, movement_type, quantity_change, reference_id, reference_type)
                 VALUES (?, 'sale_edit', ?, ?, 'sale')`,
                [item.product_id, item.quantity, id],
                (err) => {
                  if (err) callback(err);
                }
              );
            }
          );
        });

        // Calculate new total
        const { sale_date, items } = sale;
        let totalAmount = 0;
        items.forEach((item) => {
          totalAmount += item.subtotal;
        });

        // Update sale
        db.run(
          'UPDATE sales SET sale_date = ?, total_amount = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [sale_date, totalAmount, id],
          (err) => {
            if (err) {
              callback(err);
              return;
            }

            // Delete old items
            db.run('DELETE FROM sale_items WHERE sale_id = ?', [id], (err) => {
              if (err) {
                callback(err);
                return;
              }

              let itemsProcessed = 0;
              if (items.length === 0) {
                callback(null, id);
                return;
              }

              // Insert new items and update inventory
              items.forEach((item) => {
                db.run(
                  'INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)',
                  [id, item.product_id, item.quantity, item.unit_price, item.subtotal],
                  (err) => {
                    if (err) {
                      callback(err);
                      return;
                    }

                    // Update product stock
                    db.run(
                      'UPDATE products SET current_stock = current_stock - ? WHERE id = ?',
                      [item.quantity, item.product_id],
                      (err) => {
                        if (err) {
                          callback(err);
                          return;
                        }

                        // Log inventory movement
                        db.run(
                          `INSERT INTO inventory_movements (product_id, movement_type, quantity_change, reference_id, reference_type)
                           VALUES (?, 'sale_edit', ?, ?, 'sale')`,
                          [item.product_id, -item.quantity, id],
                          (err) => {
                            if (err) {
                              callback(err);
                              return;
                            }

                            itemsProcessed++;
                            if (itemsProcessed === items.length) {
                              callback(null, id);
                            }
                          }
                        );
                      }
                    );
                  }
                );
              });
            });
          }
        );
      })
      .catch(callback);
  });
}

function deleteSale(id) {
  return runTransaction((db, callback) => {
    // Get sale items
    db.all('SELECT * FROM sale_items WHERE sale_id = ?', [id], (err, items) => {
      if (err) {
        callback(err);
        return;
      }

      // Reverse inventory changes
      let itemsProcessed = 0;
      if (items.length === 0) {
        db.run('DELETE FROM sales WHERE id = ?', [id], (err) => {
          if (err) callback(err);
          else callback(null, { success: true });
        });
        return;
      }

      items.forEach((item) => {
        db.run(
          'UPDATE products SET current_stock = current_stock + ? WHERE id = ?',
          [item.quantity, item.product_id],
          (err) => {
            if (err) {
              callback(err);
              return;
            }

            db.run(
              `INSERT INTO inventory_movements (product_id, movement_type, quantity_change, reference_id, reference_type)
               VALUES (?, 'sale_delete', ?, ?, 'sale')`,
              [item.product_id, item.quantity, id],
              (err) => {
                if (err) {
                  callback(err);
                  return;
                }

                itemsProcessed++;
                if (itemsProcessed === items.length) {
                  db.run('DELETE FROM sales WHERE id = ?', [id], (err) => {
                    if (err) callback(err);
                    else callback(null, { success: true });
                  });
                }
              }
            );
          }
        );
      });
    });
  });
}

// Purchases
function getAllPurchases(filters = {}) {
  return new Promise((resolve, reject) => {
    let query = 'SELECT * FROM purchases';
    const params = [];

    if (filters.startDate && filters.endDate) {
      query += ' WHERE purchase_date BETWEEN ? AND ?';
      params.push(filters.startDate, filters.endDate);
    } else if (filters.startDate) {
      query += ' WHERE purchase_date >= ?';
      params.push(filters.startDate);
    } else if (filters.endDate) {
      query += ' WHERE purchase_date <= ?';
      params.push(filters.endDate);
    }

    query += ' ORDER BY purchase_date DESC, created_at DESC LIMIT ?';
    params.push(filters.limit || 100);

    db.all(query, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getPurchase(id) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM purchases WHERE id = ?', [id], (err, purchase) => {
      if (err) {
        reject(err);
        return;
      }
      if (!purchase) {
        resolve(null);
        return;
      }

      db.all(
        `SELECT pi.*, p.name as product_name, p.unit as product_unit
         FROM purchase_items pi
         JOIN products p ON pi.product_id = p.id
         WHERE pi.purchase_id = ?`,
        [id],
        (err, items) => {
          if (err) reject(err);
          else {
            purchase.items = items;
            resolve(purchase);
          }
        }
      );
    });
  });
}

function createPurchase(purchase) {
  return runTransaction((db, callback) => {
    const { supplier_name, purchase_date, items } = purchase;

    // Insert purchase
    db.run('INSERT INTO purchases (supplier_name, purchase_date) VALUES (?, ?)', [supplier_name, purchase_date], function (err) {
      if (err) {
        callback(err);
        return;
      }

      const purchaseId = this.lastID;
      let itemsProcessed = 0;

      if (items.length === 0) {
        callback(null, purchaseId);
        return;
      }

      // Insert purchase items and update inventory
      items.forEach((item) => {
        db.run(
          'INSERT INTO purchase_items (purchase_id, product_id, quantity, cost_price, subtotal) VALUES (?, ?, ?, ?, ?)',
          [purchaseId, item.product_id, item.quantity, item.cost_price, item.subtotal],
          (err) => {
            if (err) {
              callback(err);
              return;
            }

            // Update product stock and cost price
            db.run(
              'UPDATE products SET current_stock = current_stock + ?, cost_price = ? WHERE id = ?',
              [item.quantity, item.cost_price, item.product_id],
              (err) => {
                if (err) {
                  callback(err);
                  return;
                }

                // Log inventory movement
                db.run(
                  `INSERT INTO inventory_movements (product_id, movement_type, quantity_change, reference_id, reference_type)
                   VALUES (?, 'purchase', ?, ?, 'purchase')`,
                  [item.product_id, item.quantity, purchaseId],
                  (err) => {
                    if (err) {
                      callback(err);
                      return;
                    }

                    itemsProcessed++;
                    if (itemsProcessed === items.length) {
                      callback(null, purchaseId);
                    }
                  }
                );
              }
            );
          }
        );
      });
    });
  });
}

function updatePurchase(id, purchase) {
  return runTransaction((db, callback) => {
    // Get old purchase data
    getPurchase(id)
      .then((oldPurchase) => {
        if (!oldPurchase) {
          callback(new Error('Purchase not found'));
          return;
        }

        // Reverse old inventory changes
        oldPurchase.items.forEach((item) => {
          db.run(
            'UPDATE products SET current_stock = current_stock - ? WHERE id = ?',
            [item.quantity, item.product_id],
            (err) => {
              if (err) callback(err);
            }
          );
        });

        const { supplier_name, purchase_date, items } = purchase;

        // Update purchase
        db.run(
          'UPDATE purchases SET supplier_name = ?, purchase_date = ? WHERE id = ?',
          [supplier_name, purchase_date, id],
          (err) => {
            if (err) {
              callback(err);
              return;
            }

            // Delete old items
            db.run('DELETE FROM purchase_items WHERE purchase_id = ?', [id], (err) => {
              if (err) {
                callback(err);
                return;
              }

              let itemsProcessed = 0;
              if (items.length === 0) {
                callback(null, id);
                return;
              }

              // Insert new items and update inventory
              items.forEach((item) => {
                db.run(
                  'INSERT INTO purchase_items (purchase_id, product_id, quantity, cost_price, subtotal) VALUES (?, ?, ?, ?, ?)',
                  [id, item.product_id, item.quantity, item.cost_price, item.subtotal],
                  (err) => {
                    if (err) {
                      callback(err);
                      return;
                    }

                    // Update product stock and cost price
                    db.run(
                      'UPDATE products SET current_stock = current_stock + ?, cost_price = ? WHERE id = ?',
                      [item.quantity, item.cost_price, item.product_id],
                      (err) => {
                        if (err) {
                          callback(err);
                          return;
                        }

                        itemsProcessed++;
                        if (itemsProcessed === items.length) {
                          callback(null, id);
                        }
                      }
                    );
                  }
                );
              });
            });
          }
        );
      })
      .catch(callback);
  });
}

function deletePurchase(id) {
  return runTransaction((db, callback) => {
    // Get purchase items
    db.all('SELECT * FROM purchase_items WHERE purchase_id = ?', [id], (err, items) => {
      if (err) {
        callback(err);
        return;
      }

      // Reverse inventory changes
      let itemsProcessed = 0;
      if (items.length === 0) {
        db.run('DELETE FROM purchases WHERE id = ?', [id], (err) => {
          if (err) callback(err);
          else callback(null, { success: true });
        });
        return;
      }

      items.forEach((item) => {
        db.run(
          'UPDATE products SET current_stock = current_stock - ? WHERE id = ?',
          [item.quantity, item.product_id],
          (err) => {
            if (err) {
              callback(err);
              return;
            }

            itemsProcessed++;
            if (itemsProcessed === items.length) {
              db.run('DELETE FROM purchases WHERE id = ?', [id], (err) => {
                if (err) callback(err);
                else callback(null, { success: true });
              });
            }
          }
        );
      });
    });
  });
}

// Reports
function getDailyStats(date) {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT 
        COUNT(DISTINCT s.id) as sales_count,
        COALESCE(SUM(s.total_amount), 0) as total_sales,
        COALESCE(SUM(
          (si.unit_price - p.cost_price) * si.quantity
        ), 0) as total_profit
      FROM sales s
      LEFT JOIN sale_items si ON s.id = si.sale_id
      LEFT JOIN products p ON si.product_id = p.id
      WHERE DATE(s.sale_date) = DATE(?)`,
      [date],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows[0] || { sales_count: 0, total_sales: 0, total_profit: 0 });
      }
    );
  });
}

function getSalesTrend(startDate, endDate, period = 'day') {
  return new Promise((resolve, reject) => {
    let dateFormat = "strftime('%Y-%m-%d', sale_date)";
    let groupBy = "strftime('%Y-%m-%d', sale_date)";

    if (period === 'week') {
      dateFormat = "strftime('%Y-W%W', sale_date)";
      groupBy = "strftime('%Y-W%W', sale_date)";
    } else if (period === 'month') {
      dateFormat = "strftime('%Y-%m', sale_date)";
      groupBy = "strftime('%Y-%m', sale_date)";
    }

    db.all(
      `SELECT 
        ${dateFormat} as period,
        SUM(total_amount) as sales
      FROM sales
      WHERE sale_date BETWEEN ? AND ?
      GROUP BY ${groupBy}
      ORDER BY period`,
      [startDate, endDate],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getProfitTrend(startDate, endDate, period = 'day') {
  return new Promise((resolve, reject) => {
    let dateFormat = "strftime('%Y-%m-%d', s.sale_date)";
    let groupBy = "strftime('%Y-%m-%d', s.sale_date)";

    if (period === 'week') {
      dateFormat = "strftime('%Y-W%W', s.sale_date)";
      groupBy = "strftime('%Y-W%W', s.sale_date)";
    } else if (period === 'month') {
      dateFormat = "strftime('%Y-%m', s.sale_date)";
      groupBy = "strftime('%Y-%m', s.sale_date)";
    }

    db.all(
      `SELECT 
        ${dateFormat} as period,
        SUM((si.unit_price - p.cost_price) * si.quantity) as profit
      FROM sales s
      JOIN sale_items si ON s.id = si.sale_id
      JOIN products p ON si.product_id = p.id
      WHERE s.sale_date BETWEEN ? AND ?
      GROUP BY ${groupBy}
      ORDER BY period`,
      [startDate, endDate],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getCategorySales(startDate, endDate) {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT 
        COALESCE(c.name, 'Uncategorized') as category,
        SUM(si.quantity) as quantity_sold,
        SUM(si.subtotal) as total_sales
      FROM sale_items si
      JOIN sales s ON si.sale_id = s.id
      JOIN products p ON si.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE s.sale_date BETWEEN ? AND ?
      GROUP BY c.name
      ORDER BY total_sales DESC`,
      [startDate, endDate],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getTopItems(startDate, endDate, limit = 10) {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT 
        p.id,
        p.name,
        p.unit,
        SUM(si.quantity) as quantity_sold,
        SUM(si.subtotal) as total_sales
      FROM sale_items si
      JOIN sales s ON si.sale_id = s.id
      JOIN products p ON si.product_id = p.id
      WHERE s.sale_date BETWEEN ? AND ?
      GROUP BY p.id
      ORDER BY quantity_sold DESC
      LIMIT ?`,
      [startDate, endDate, limit],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getDeadStock(startDate, endDate) {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT p.*
       FROM products p
       WHERE p.enabled = 1
       AND p.id NOT IN (
         SELECT DISTINCT si.product_id
         FROM sale_items si
         JOIN sales s ON si.sale_id = s.id
         WHERE s.sale_date BETWEEN ? AND ?
       )
       ORDER BY p.name`,
      [startDate, endDate],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getLowStock() {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT * FROM products
       WHERE enabled = 1 AND current_stock <= min_stock_level
       ORDER BY (current_stock - min_stock_level) ASC`,
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

function getInventoryHistory(filters = {}) {
  return new Promise((resolve, reject) => {
    let query = `SELECT 
      im.*,
      p.name as product_name
    FROM inventory_movements im
    JOIN products p ON im.product_id = p.id
    WHERE 1=1`;
    const params = [];

    if (filters.productId) {
      query += ' AND im.product_id = ?';
      params.push(filters.productId);
    }

    if (filters.startDate) {
      query += ' AND im.created_at >= ?';
      params.push(filters.startDate);
    }

    if (filters.endDate) {
      query += ' AND im.created_at <= ?';
      params.push(filters.endDate);
    }

    query += ' ORDER BY im.created_at DESC LIMIT ?';
    params.push(filters.limit || 1000);

    db.all(query, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

module.exports = {
  initDatabase,
  // Categories
  getAllCategories,
  createCategory,
  deleteCategory,
  // Subcategories
  getSubcategoriesByCategory,
  createSubcategory,
  deleteSubcategory,
  // Products
  getAllProducts,
  getProduct,
  searchProducts,
  getProductsByCategory,
  getProductsBySubcategory,
  createProduct,
  updateProduct,
  deleteProduct,
  correctStock,
  // Sales
  getAllSales,
  getSale,
  createSale,
  updateSale,
  deleteSale,
  // Purchases
  getAllPurchases,
  getPurchase,
  createPurchase,
  updatePurchase,
  deletePurchase,
  // Reports
  getDailyStats,
  getSalesTrend,
  getProfitTrend,
  getCategorySales,
  getTopItems,
  getDeadStock,
  getLowStock,
  getInventoryHistory,
};

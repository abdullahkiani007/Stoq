# Store Management System

A desktop application for managing store operations including sales, inventory, purchases, and reporting. Built with Electron, React, and SQLite.

## Features

### Phase 1 (Core Features)

- **Sales Recording**
  - Fast product search by name/alias
  - Quantity-first entry workflow
  - Real-time total calculation
  - Edit and delete recent sales
  - Automatic inventory updates

- **Product & Inventory Management**
  - Add/edit products with full details
  - Product aliases for quick search
  - Category and unit management
  - Cost and selling price tracking
  - Current stock and minimum stock levels
  - Enable/disable products
  - Manual stock correction with notes
  - Automatic inventory updates on sales/purchases

- **Purchase Tracking**
  - Record purchases with supplier information
  - Track purchase date and items
  - Automatic stock updates
  - Edit and delete purchases

- **Reports & Insights**
  - Daily statistics (sales, profit, count)
  - Sales and profit trends (daily/weekly/monthly)
  - Category-wise sales breakdown
  - Top-selling items
  - Dead stock identification
  - Low stock alerts
  - Inventory movement history
  - CSV/Excel export functionality

## Technical Stack

- **Electron**: Desktop application framework
- **React**: UI library
- **SQLite**: Local database
- **Tailwind CSS**: Styling
- **Recharts**: Chart visualization
- **PapaParse**: CSV parsing
- **XLSX**: Excel export

## Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

## Development

Run the application in development mode:

```bash
npm run dev
```

This will:
- Start the React development server
- Launch Electron with hot reload

## Building

Build the React app:

```bash
npm run build
```

Package for Windows:

```bash
npm run package:win
```

## Project Structure

```
SMS/
├── src/
│   ├── main/              # Electron main process
│   │   ├── main.js        # Entry point
│   │   ├── database.js    # SQLite operations
│   │   └── ipc-handlers.js # IPC handlers
│   ├── renderer/          # React application
│   │   ├── pages/         # Main pages
│   │   ├── components/    # Reusable components
│   │   └── styles/        # Styles
│   └── preload.js         # Preload script
└── public/                # Static assets
```

## Database

The application uses SQLite with the following main tables:
- `products`: Product information
- `sales`: Sales records
- `sale_items`: Items in each sale
- `purchases`: Purchase records
- `purchase_items`: Items in each purchase
- `inventory_movements`: Inventory change history

Database file is stored in the user's app data directory.

## Keyboard Shortcuts

- **Tab**: Navigate between fields
- **Enter**: Submit forms, add items
- **Escape**: Close modals, cancel operations
- **Arrow Keys**: Navigate search suggestions
- **Ctrl+F**: Focus search (in some contexts)

## Features

- **Offline-first**: All data stored locally
- **Atomic operations**: All database writes are transactional
- **Keyboard-centric**: Full keyboard navigation support
- **No authentication**: Single-user application
- **No cloud**: Fully offline operation

## License

MIT

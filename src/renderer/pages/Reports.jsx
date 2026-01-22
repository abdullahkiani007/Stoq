import React, { useState, useEffect } from 'react';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import Button from '../components/Button';
import Input from '../components/Input';
import Table from '../components/Table';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { electronAPI } from '../utils/electronAPI';

function Reports() {
  const [dailyStats, setDailyStats] = useState(null);
  const [salesTrend, setSalesTrend] = useState([]);
  const [profitTrend, setProfitTrend] = useState([]);
  const [categorySales, setCategorySales] = useState([]);
  const [topItems, setTopItems] = useState([]);
  const [deadStock, setDeadStock] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [inventoryHistory, setInventoryHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [period, setPeriod] = useState('day');
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [activeTab, setActiveTab] = useState('daily');

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

  useEffect(() => {
    loadDailyStats();
    loadTrends();
    loadCategorySales();
    loadTopItems();
    loadDeadStock();
    loadLowStock();
  }, []);

  useEffect(() => {
    loadDailyStats();
  }, [selectedDate]);

  useEffect(() => {
    loadTrends();
    loadCategorySales();
    loadTopItems();
    loadDeadStock();
  }, [dateRange, period]);

  const loadDailyStats = async () => {
    setLoading(true);
    try {
      const stats = await electronAPI.getDailyStats(selectedDate);
      setDailyStats(stats);
    } catch (error) {
      console.error('Error loading daily stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTrends = async () => {
    setLoading(true);
    try {
      const sales = await electronAPI.getSalesTrend(dateRange.startDate, dateRange.endDate, period);
      const profit = await electronAPI.getProfitTrend(dateRange.startDate, dateRange.endDate, period);
      setSalesTrend(sales);
      setProfitTrend(profit);
    } catch (error) {
      console.error('Error loading trends:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCategorySales = async () => {
    try {
      const data = await electronAPI.getCategorySales(dateRange.startDate, dateRange.endDate);
      setCategorySales(data);
    } catch (error) {
      console.error('Error loading category sales:', error);
    }
  };

  const loadTopItems = async () => {
    try {
      const data = await electronAPI.getTopItems(dateRange.startDate, dateRange.endDate, 10);
      setTopItems(data);
    } catch (error) {
      console.error('Error loading top items:', error);
    }
  };

  const loadDeadStock = async () => {
    try {
      const data = await electronAPI.getDeadStock(dateRange.startDate, dateRange.endDate);
      setDeadStock(data);
    } catch (error) {
      console.error('Error loading dead stock:', error);
    }
  };

  const loadLowStock = async () => {
    try {
      const data = await electronAPI.getLowStock();
      setLowStock(data);
    } catch (error) {
      console.error('Error loading low stock:', error);
    }
  };

  const loadInventoryHistory = async () => {
    setLoading(true);
    try {
      const data = await electronAPI.getInventoryHistory({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        limit: 1000,
      });
      setInventoryHistory(data);
    } catch (error) {
      console.error('Error loading inventory history:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = (data, filename) => {
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  };

  const exportToExcel = (data, filename) => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, filename);
  };

  const handleExport = (data, filename, format) => {
    if (format === 'csv') {
      exportToCSV(data, `${filename}.csv`);
    } else {
      exportToExcel(data, `${filename}.xlsx`);
    }
  };

  const tabs = [
    { id: 'daily', label: 'Daily Stats' },
    { id: 'trends', label: 'Trends' },
    { id: 'category', label: 'Category Sales' },
    { id: 'top', label: 'Top Items' },
    { id: 'stock', label: 'Stock Reports' },
    { id: 'history', label: 'Inventory History' },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Reports</h1>
      </div>

      <div className="bg-white rounded-lg shadow-md mb-6">
        <div className="border-b">
          <div className="flex space-x-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-gray-100 border-b-2 border-blue-500 text-blue-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeTab === 'daily' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Daily Statistics</h2>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-auto"
              />
            </div>
            {loading ? (
              <div className="text-center py-8">
                <div className="inline-block w-8 h-8 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin"></div>
              </div>
            ) : dailyStats ? (
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="text-sm text-gray-600">Total Sales</div>
                  <div className="text-2xl font-bold text-blue-600">
                    ${parseFloat(dailyStats.total_sales || 0).toFixed(2)}
                  </div>
                </div>
                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="text-sm text-gray-600">Total Profit</div>
                  <div className="text-2xl font-bold text-green-600">
                    ${parseFloat(dailyStats.total_profit || 0).toFixed(2)}
                  </div>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg">
                  <div className="text-sm text-gray-600">Number of Sales</div>
                  <div className="text-2xl font-bold text-purple-600">
                    {dailyStats.sales_count || 0}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">No data available</div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'trends' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Sales & Profit Trends</h2>
              <div className="flex space-x-4">
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="px-3 py-2 border rounded"
                >
                  <option value="day">Daily</option>
                  <option value="week">Weekly</option>
                  <option value="month">Monthly</option>
                </select>
                <Input
                  type="date"
                  label="Start"
                  value={dateRange.startDate}
                  onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                  className="w-auto"
                />
                <Input
                  type="date"
                  label="End"
                  value={dateRange.endDate}
                  onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                  className="w-auto"
                />
                <Button
                  variant="secondary"
                  onClick={() => handleExport([...salesTrend, ...profitTrend], 'trends', 'csv')}
                >
                  Export CSV
                </Button>
              </div>
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={salesTrend.map((s, i) => ({
                  period: s.period,
                  sales: parseFloat(s.sales || 0),
                  profit: parseFloat(profitTrend[i]?.profit || 0),
                }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="period" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="sales" stroke="#8884d8" name="Sales ($)" />
                  <Line type="monotone" dataKey="profit" stroke="#82ca9d" name="Profit ($)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'category' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Category-wise Sales</h2>
              <div className="flex space-x-2">
                <Button
                  variant="secondary"
                  onClick={() => handleExport(categorySales, 'category_sales', 'csv')}
                >
                  Export CSV
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleExport(categorySales, 'category_sales', 'excel')}
                >
                  Export Excel
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categorySales}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="category" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="total_sales" fill="#8884d8" name="Sales ($)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categorySales}
                      dataKey="total_sales"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      label
                    >
                      {categorySales.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            <Table
              columns={[
                { header: 'Category', accessor: 'category' },
                { header: 'Quantity Sold', accessor: 'quantity_sold', render: (row) => parseFloat(row.quantity_sold || 0).toFixed(2) },
                { header: 'Total Sales', accessor: 'total_sales', render: (row) => `$${parseFloat(row.total_sales || 0).toFixed(2)}` },
              ]}
              data={categorySales}
            />
          </div>
        </div>
      )}

      {activeTab === 'top' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Top Selling Items</h2>
              <div className="flex space-x-2">
                <Button
                  variant="secondary"
                  onClick={() => handleExport(topItems, 'top_items', 'csv')}
                >
                  Export CSV
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleExport(topItems, 'top_items', 'excel')}
                >
                  Export Excel
                </Button>
              </div>
            </div>
            <Table
              columns={[
                { header: 'Product', accessor: 'name' },
                { header: 'Unit', accessor: 'product_unit' },
                { header: 'Quantity Sold', accessor: 'quantity_sold', render: (row) => parseFloat(row.quantity_sold || 0).toFixed(2) },
                { header: 'Total Sales', accessor: 'total_sales', render: (row) => `$${parseFloat(row.total_sales || 0).toFixed(2)}` },
              ]}
              data={topItems}
            />
          </div>
        </div>
      )}

      {activeTab === 'stock' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Low Stock Items</h2>
              <div className="flex space-x-2">
                <Button
                  variant="secondary"
                  onClick={() => handleExport(lowStock, 'low_stock', 'csv')}
                >
                  Export CSV
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleExport(lowStock, 'low_stock', 'excel')}
                >
                  Export Excel
                </Button>
              </div>
            </div>
            <Table
              columns={[
                { header: 'Product', accessor: 'name' },
                { header: 'Category', accessor: 'category' },
                { header: 'Current Stock', accessor: 'current_stock', render: (row) => `${parseFloat(row.current_stock || 0).toFixed(2)} ${row.unit}` },
                { header: 'Min Level', accessor: 'min_stock_level', render: (row) => `${parseFloat(row.min_stock_level || 0).toFixed(2)} ${row.unit}` },
              ]}
              data={lowStock}
            />
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Dead Stock (No Sales in Period)</h2>
              <div className="flex space-x-2">
                <Button
                  variant="secondary"
                  onClick={() => handleExport(deadStock, 'dead_stock', 'csv')}
                >
                  Export CSV
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleExport(deadStock, 'dead_stock', 'excel')}
                >
                  Export Excel
                </Button>
              </div>
            </div>
            <Table
              columns={[
                { header: 'Product', accessor: 'name' },
                { header: 'Category', accessor: 'category' },
                { header: 'Current Stock', accessor: 'current_stock', render: (row) => `${parseFloat(row.current_stock || 0).toFixed(2)} ${row.unit}` },
                { header: 'Selling Price', accessor: 'selling_price', render: (row) => `$${parseFloat(row.selling_price || 0).toFixed(2)}` },
              ]}
              data={deadStock}
            />
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Inventory Movement History</h2>
              <div className="flex space-x-4">
                <Input
                  type="date"
                  label="Start"
                  value={dateRange.startDate}
                  onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                  className="w-auto"
                />
                <Input
                  type="date"
                  label="End"
                  value={dateRange.endDate}
                  onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                  className="w-auto"
                />
                <Button variant="secondary" onClick={loadInventoryHistory}>
                  Load History
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleExport(inventoryHistory, 'inventory_history', 'csv')}
                >
                  Export CSV
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleExport(inventoryHistory, 'inventory_history', 'excel')}
                >
                  Export Excel
                </Button>
              </div>
            </div>
            <Table
              columns={[
                { header: 'Date', accessor: 'created_at', render: (row) => new Date(row.created_at).toLocaleString() },
                { header: 'Product', accessor: 'product_name' },
                { header: 'Type', accessor: 'movement_type' },
                { header: 'Change', accessor: 'quantity_change', render: (row) => {
                  const change = parseFloat(row.quantity_change || 0);
                  return <span className={change >= 0 ? 'text-green-600' : 'text-red-600'}>{change >= 0 ? '+' : ''}{change.toFixed(2)}</span>;
                }},
                { header: 'Note', accessor: 'note' },
              ]}
              data={inventoryHistory}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default Reports;

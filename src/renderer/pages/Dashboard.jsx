import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import Button from '../components/Button';
import Table from '../components/Table';
import { electronAPI } from '../utils/electronAPI';

function Dashboard() {
  const navigate = useNavigate();
  const [todayStats, setTodayStats] = useState(null);
  const [yesterdayStats, setYesterdayStats] = useState(null);
  const [weekStats, setWeekStats] = useState(null);
  const [monthStats, setMonthStats] = useState(null);
  const [recentSales, setRecentSales] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [topItemsToday, setTopItemsToday] = useState([]);
  const [salesTrend, setSalesTrend] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
    // Refresh every 30 seconds
    const interval = setInterval(loadDashboardData, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const todayDate = new Date().toISOString().split('T')[0];
      const yesterdayDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      // Load stats
      const [todayStatsData, yesterdayStatsData, weekSales, monthSales, weekProfit, monthProfit, sales, lowStockItems, topItems, trend] = await Promise.all([
        electronAPI.getDailyStats(todayDate),
        electronAPI.getDailyStats(yesterdayDate),
        electronAPI.getSalesTrend(weekAgo, todayDate, 'day'),
        electronAPI.getSalesTrend(monthAgo, todayDate, 'day'),
        electronAPI.getProfitTrend(weekAgo, todayDate, 'day'),
        electronAPI.getProfitTrend(monthAgo, todayDate, 'day'),
        electronAPI.getSales({ limit: 10 }),
        electronAPI.getLowStock(),
        electronAPI.getTopItems(todayDate, todayDate, 5),
        electronAPI.getSalesTrend(weekAgo, todayDate, 'day'),
      ]);

      setTodayStats(todayStatsData);
      setYesterdayStats(yesterdayStatsData);
      
      // Calculate week and month totals
      const weekTotalSales = weekSales.reduce((sum, day) => sum + parseFloat(day.sales || 0), 0);
      const monthTotalSales = monthSales.reduce((sum, day) => sum + parseFloat(day.sales || 0), 0);
      const weekTotalProfit = weekProfit.reduce((sum, day) => sum + parseFloat(day.profit || 0), 0);
      const monthTotalProfit = monthProfit.reduce((sum, day) => sum + parseFloat(day.profit || 0), 0);
      
      setWeekStats({ total_sales: weekTotalSales, total_profit: weekTotalProfit });
      setMonthStats({ total_sales: monthTotalSales, total_profit: monthTotalProfit });

      setRecentSales(sales);
      setLowStock(lowStockItems);
      setTopItemsToday(topItems);
      setSalesTrend(trend);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getPercentageChange = (current, previous) => {
    if (!previous || previous === 0) return null;
    const change = ((current - previous) / previous) * 100;
    return change.toFixed(1);
  };

  const formatCurrency = (amount) => {
    return `$${parseFloat(amount || 0).toFixed(2)}`;
  };

  if (loading && !todayStats) {
    return (
      <div className="text-center py-12">
        <div className="inline-block w-12 h-12 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="mt-4 text-gray-600">Loading dashboard...</p>
      </div>
    );
  }

  const salesChange = getPercentageChange(
    parseFloat(todayStats?.total_sales || 0),
    parseFloat(yesterdayStats?.total_sales || 0)
  );
  const profitChange = getPercentageChange(
    parseFloat(todayStats?.total_profit || 0),
    parseFloat(yesterdayStats?.total_profit || 0)
  );
  const transactionsChange = getPercentageChange(
    parseFloat(todayStats?.sales_count || 0),
    parseFloat(yesterdayStats?.sales_count || 0)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">Overview of your store performance</p>
        </div>
        <div className="flex space-x-2">
          <Button variant="primary" onClick={() => navigate('/sales')}>
            + New Sale
          </Button>
          <Button variant="secondary" onClick={loadDashboardData}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Sales */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Today's Sales</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(todayStats?.total_sales || 0)}
              </p>
              {salesChange !== null && (
                <p className={`text-sm mt-1 ${salesChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {salesChange >= 0 ? '↑' : '↓'} {Math.abs(salesChange)}% vs yesterday
                </p>
              )}
            </div>
            <div className="bg-blue-100 rounded-full p-3">
              <span className="text-2xl">💰</span>
            </div>
          </div>
        </div>

        {/* Today's Profit */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Today's Profit</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(todayStats?.total_profit || 0)}
              </p>
              {profitChange !== null && (
                <p className={`text-sm mt-1 ${profitChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {profitChange >= 0 ? '↑' : '↓'} {Math.abs(profitChange)}% vs yesterday
                </p>
              )}
            </div>
            <div className="bg-green-100 rounded-full p-3">
              <span className="text-2xl">💵</span>
            </div>
          </div>
        </div>

        {/* Transactions */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Transactions</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {todayStats?.sales_count || 0}
              </p>
              {transactionsChange !== null && (
                <p className={`text-sm mt-1 ${transactionsChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {transactionsChange >= 0 ? '↑' : '↓'} {Math.abs(transactionsChange)}% vs yesterday
                </p>
              )}
            </div>
            <div className="bg-purple-100 rounded-full p-3">
              <span className="text-2xl">📊</span>
            </div>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Low Stock Items</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {lowStock.length}
              </p>
              <p className="text-sm text-red-600 mt-1">
                {lowStock.length > 0 ? 'Action needed' : 'All good'}
              </p>
            </div>
            <div className="bg-red-100 rounded-full p-3">
              <span className="text-2xl">⚠️</span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts and Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales Trend Chart */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">7-Day Sales Trend</h2>
            <Button variant="secondary" size="sm" onClick={() => navigate('/reports')}>
              View Details
            </Button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesTrend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="period" />
                <YAxis />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="sales" 
                  stroke="#8884d8" 
                  name="Sales ($)"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Products Today */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Top Products Today</h2>
            <Button variant="secondary" size="sm" onClick={() => navigate('/reports')}>
              View All
            </Button>
          </div>
          {topItemsToday.length > 0 ? (
            <div className="space-y-3">
              {topItemsToday.map((item, index) => (
                <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center font-bold text-blue-600">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-sm text-gray-500">{item.quantity_sold} {item.unit} sold</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatCurrency(item.total_sales)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              No sales today yet
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Sales */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Recent Sales</h2>
            <Button variant="secondary" size="sm" onClick={() => navigate('/sales')}>
              View All
            </Button>
          </div>
          {recentSales.length > 0 ? (
            <div className="space-y-2">
              {recentSales.slice(0, 5).map((sale) => (
                <div
                  key={sale.id}
                  className="flex items-center justify-between p-3 border rounded hover:bg-gray-50 cursor-pointer"
                  onClick={() => navigate('/sales')}
                >
                  <div>
                    <p className="font-medium">{new Date(sale.sale_date).toLocaleDateString()}</p>
                    <p className="text-sm text-gray-500">
                      {new Date(sale.created_at).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-green-600">{formatCurrency(sale.total_amount)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              No recent sales
            </div>
          )}
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Low Stock Alerts</h2>
            <Button variant="secondary" size="sm" onClick={() => navigate('/products')}>
              Manage
            </Button>
          </div>
          {lowStock.length > 0 ? (
            <div className="space-y-2">
              {lowStock.slice(0, 5).map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between p-3 border border-red-200 bg-red-50 rounded hover:bg-red-100 cursor-pointer"
                  onClick={() => navigate('/products')}
                >
                  <div>
                    <p className="font-medium">{product.name}</p>
                    <p className="text-sm text-red-600">
                      {parseFloat(product.current_stock).toFixed(2)} {product.unit} 
                      {' '}(min: {parseFloat(product.min_stock_level).toFixed(2)})
                    </p>
                  </div>
                  <div className="text-red-600 font-semibold">⚠️</div>
                </div>
              ))}
              {lowStock.length > 5 && (
                <p className="text-center text-sm text-gray-500 mt-2">
                  +{lowStock.length - 5} more items
                </p>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <span className="text-green-600 text-2xl">✓</span>
              <p className="mt-2">All products are well stocked</p>
            </div>
          )}
        </div>
      </div>

      {/* Quick Stats Summary */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold mb-4">Period Summary</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-blue-50 rounded">
            <p className="text-sm text-gray-600">This Week - Sales</p>
            <p className="text-2xl font-bold text-blue-600 mt-1">
              {formatCurrency(weekStats?.total_sales || 0)}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Profit: {formatCurrency(weekStats?.total_profit || 0)}
            </p>
          </div>
          <div className="p-4 bg-green-50 rounded">
            <p className="text-sm text-gray-600">This Month - Sales</p>
            <p className="text-2xl font-bold text-green-600 mt-1">
              {formatCurrency(monthStats?.total_sales || 0)}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Profit: {formatCurrency(monthStats?.total_profit || 0)}
            </p>
          </div>
          <div className="p-4 bg-purple-50 rounded">
            <p className="text-sm text-gray-600">Avg Daily Sales</p>
            <p className="text-2xl font-bold text-purple-600 mt-1">
              {formatCurrency((parseFloat(weekStats?.total_sales || 0) / 7).toFixed(2))}
            </p>
          </div>
          <div className="p-4 bg-yellow-50 rounded">
            <p className="text-sm text-gray-600">Profit Margin</p>
            <p className="text-2xl font-bold text-yellow-600 mt-1">
              {weekStats?.total_sales > 0 
                ? `${((parseFloat(weekStats?.total_profit || 0) / parseFloat(weekStats?.total_sales || 1)) * 100).toFixed(1)}%`
                : '0%'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;

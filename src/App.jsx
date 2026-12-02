import '@mantine/core/styles.css';
import { MantineProvider } from '@mantine/core';

import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Notifications } from '@mantine/notifications';



import Home from './modules/Home';
import Dashboard from './components/Dashboard';
import Stratergies from './components/Stratergies';
import Subscriptions from './components/Subscriptions';
import Reports from './components/Reports';
import Createstratergy from './components/Createstratergy';
import Tradersignal from './components/Tradersignal';
import Profile from './components/Profile';
import Planandpricing from './components/Planandpricing';
import Tutorials from './components/Tutorials';
import Login from './auth/Login.jsx';
import Signup from './auth/Signup.jsx';
import Brokers from './components/Brokers.jsx';
import Createtradersignal from './components/Createtradersignal.jsx';
import StrategyLive from './components/StrategyLive.jsx';
import Verifymail from './auth/Verifymail.jsx';
import About from './components/About.jsx';
import TermsPage from './components/Termspage.jsx';
import PrivacyPolicyPage from './components/Privacypolicypage.jsx';
import Demataccount from './components/Demataccount.jsx';
import AliceCallback from './components/Alicecallback.jsx';
import UpstoxCallback from './components/UpstoxCallback.jsx';
import ChangePassword from './components/ChangePassword.jsx';
import Flatradecallback from './components/Flartradecallback.jsx';
import Backtest from './components/backtest/Backtest.jsx';
import BacktestStrategy from './components/backtest/BacktestStrategy.jsx';
import MarketCharts from './components/marketcharts/MarketCharts.jsx';


function App() {
  return (
        
      <Router>
        <Routes>

          {/* ================= AUTH ROUTES ================= */}
          <Route
            path="/auth/login"
            element={
                <Login />
            }
          />

          <Route
            path="/auth/signup"
            element={
                <Signup />
            }
          />

          <Route
            path="/verify-email/:token"
            element={
                <Verifymail />
            }
          />
          
          <Route path="/about" element={<About />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/broker/alice/callback" element={<AliceCallback />} />
          <Route path="/broker/upstox/callback" element={<UpstoxCallback />} />
          <Route path="/broker/flatrade/callback" element={<Flatradecallback />} />

          {/* ================= USER ROUTES ================= */}
          <Route
            path="/"
            element={
                <Home />
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="strategies" element={<Stratergies />} />
            <Route path="subscriptions" element={<Subscriptions />} />
            <Route path="reports" element={<Reports />} />
            <Route path="create-strategy" element={<Createstratergy />} />
            <Route path="create-signal" element={<Tradersignal />} />
            <Route path="trader-signal" element={<Createtradersignal />} />
            {/* <Route path="profile" element={<Profile />} /> */}
            <Route path="plans" element={<Planandpricing />} />
            <Route path="tutorials" element={<Tutorials />} />
            <Route path="broker" element={<Brokers />} />
            <Route path="websocket" element={<StrategyLive />} />
            <Route path="demat" element={<Demataccount />} />
            <Route path="changepassword" element={<ChangePassword />} />
            <Route path="backtest" element={<Backtest />} />
            <Route path="backtest/:key" element={<BacktestStrategy />} />
            <Route path="market-charts" element={<MarketCharts />} />

          </Route>

        </Routes>
      </Router>
  );
}

export default App;
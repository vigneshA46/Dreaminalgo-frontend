import { useNavigate, Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/sidebar/Sidebar.jsx";
import { useEffect, useState } from "react";
import { ActionIcon } from "@mantine/core";
import { IconMenu2 } from "@tabler/icons-react";
import { useUser } from "../context/UserContext";
import { useMediaQuery } from "@mantine/hooks";
import { apiRequest } from "../utils/api";



export default function Home() {
  const navigate = useNavigate();
  const { user, logout } = useUser();
  const location = useLocation();
  const isMobile = useMediaQuery("(max-width: 768px)");


  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // premium: "Market Charts" is only in the menu for users an admin has enabled it for
  const [marketCharts, setMarketCharts] = useState(false);
  useEffect(() => {
    apiRequest("GET", "/api/market-data/access")
      .then((r) => setMarketCharts(!!r?.allowed))
      .catch(() => setMarketCharts(false));
  }, []);


  {/* <ActionIcon 
    onClick={() => setMobileOpen(true)}
     className="mobile-hamburger" 
     style={{ 
     position: "fixed", 
     top: 14, left: 14,
      zIndex: 3000,
       background: "#fff",
        border: "1px solid #ddd" }} >
         <IconMenu2 size={22} color="black" /> 
         </ActionIcon> */}

  // pages order for sidebar index
  const routeMap = [
    "/",
    //"/create-signal",
    //"/trader-signal",
    "/strategies",
    //"/subscriptions",
    "/reports",
    "/backtest",
    "/market-charts", // menu entry only shown when allowed (see Sidebar)
    //"/create-strategy",
    "/plans",
   "/tutorials"
  ];

  // detect active index from current URL
  // (sub pages like /backtest/... keep their parent menu highlighted)
  const active = routeMap.findIndex(
    (r) => location.pathname === r || (r !== "/" && location.pathname.startsWith(r + "/"))
  );

  const handleSelect = (index) => {
    navigate(routeMap[index]);
  };

  return (
    <div style={{ display: "flex" }}>
      <Sidebar
        active={active}
        onSelect={handleSelect}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        showMarketCharts={marketCharts}
      />
 <ActionIcon
  onClick={() => setMobileOpen(true)}
  className="mobile-hamburger"
  hiddenFrom="sm"
  style={{
    position: "fixed",
    top: 14,
    left: 14,
    zIndex: 3000,
    background: "#fff",
    border: "1px solid #ddd",
  }}
>
  <IconMenu2 size={22} color="black" />
</ActionIcon>

      <div
        style={{
          flex: 1,
          padding: "20px",
          transition: "margin-left 0.25s ease",
          marginLeft: isMobile
  ? 0
  : collapsed
    ? "80px"
    : "250px",
        }}
      >
        {/* PAGE CONTENT VIA ROUTES */}
        <Outlet />
      </div>
    </div>
  );
}

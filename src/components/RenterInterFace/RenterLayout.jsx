import { Outlet } from "react-router-dom";
import RenterNavbar from "./RenterNavbar";
import Footer from "../Landing-Page/Footer";

const RenterLayout = () => {
  return (
    <div className="min-h-dvh flex flex-col bg-gray-50 font-sans text-gray-900 overflow-x-clip">
      <RenterNavbar />
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 min-w-0">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

export default RenterLayout;
